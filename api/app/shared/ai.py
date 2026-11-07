import functools
import logging

from app.config import settings
from app.shared.analytics import ai_session_id_var, posthog_client
from opentelemetry import trace
from opentelemetry.sdk.trace import SpanProcessor, TracerProvider
from posthog.ai.otel import PostHogSpanProcessor
from pydantic_ai import Agent

logger = logging.getLogger(__name__)

_use_openai = False
_use_gemini = False
_api_key = None

_embedding_model = settings.embedding_model
_api_model = settings.ai_model

if settings.openai_api_key:
    logger.debug("Using OpenAI model.")
    _use_openai = True
    _api_key = settings.openai_api_key

elif settings.gemini_api_key:
    logger.debug("Using Gemini model.")
    _use_gemini = True
    _api_key = settings.gemini_api_key


class AICore:
    def __init__(self):
        self.client = None
        self.model = None

        # Use OpenAI
        if _use_openai:
            from pydantic_ai.models.openai import OpenAIChatModel
            from pydantic_ai.providers.openai import OpenAIProvider

            if settings.posthog_api_key:
                from posthog.ai.openai import AsyncOpenAI

                self.client = AsyncOpenAI(
                    api_key=_api_key,
                    base_url=settings.openai_endpoint,
                    posthog_client=posthog_client,
                )
            else:
                from openai import AsyncOpenAI

                self.client = AsyncOpenAI(
                    api_key=_api_key,
                    base_url=settings.openai_endpoint,
                )

            self.model = OpenAIChatModel(
                _api_model,
                provider=OpenAIProvider(openai_client=self.client),
            )

        # Use Gemini
        elif _use_gemini:
            from google.genai.client import Client
            from pydantic_ai.models.google import GoogleModel, GoogleModelSettings
            from pydantic_ai.providers.google import GoogleProvider

            self.client = Client(
                api_key=_api_key,
            )
            model_settings = GoogleModelSettings(
                google_thinking_config={"thinking_level": "low"}
            )
            self.model = GoogleModel(
                settings.ai_model,
                provider=GoogleProvider(client=self.client),
                settings=model_settings,
            )

            # Enable opentelemetry, handled by Posthog.
            if settings.posthog_api_key:

                class SessionIdSpanProcessor(SpanProcessor):
                    def on_start(self, span, parent_context=None) -> None:
                        session_id = ai_session_id_var.get()
                        if session_id is not None:
                            span.set_attribute("$ai_session_id", session_id)

                provider = TracerProvider()
                provider.add_span_processor(
                    PostHogSpanProcessor(
                        api_key=settings.posthog_api_key,
                    )
                )
                provider.add_span_processor(SessionIdSpanProcessor())

                trace.set_tracer_provider(provider)

                Agent.instrument_all()

        if not self.model:
            logger.debug("No AI model configured.")

    async def create_embedding(
        self, text: str | None = None, doc_bytes: bytes | None = None
    ) -> list[float]:
        """
        Create a vector embedding from text. Either `text` or `doc_bytes` must be provided.
        :param text: Text to be embedded.
        :param doc_bytes: Bytes of a PDF doc to be embedded. Only supported with gemini.
        :return: List of floats representing the vector embedding.
        """

        if text is None and doc_bytes is None:
            raise RuntimeError(
                "Embeddings require text or doc content, but neither were provided."
            )

        if _use_openai:
            if doc_bytes is not None:
                raise RuntimeError("Doc embeddings does not support openai.")

            response = await self.client.embeddings.create(
                model=_embedding_model, input=text
            )
            return response.data[0].embedding

        elif _use_gemini:
            from google.genai import types

            contents = []
            if text is not None:
                contents.append(types.Part(text=text))
            if doc_bytes is not None:
                contents.append(
                    types.Part.from_bytes(data=doc_bytes, mime_type="application/pdf")
                )

            response = await self.client.aio.models.embed_content(
                model=_embedding_model, contents=contents
            )
            return response.embeddings[0].values

        raise RuntimeError("No embedding model was configured.")


@functools.lru_cache(maxsize=1)
def get_ai_core() -> AICore:
    """
    Get the shared AI client.

    The provider client and model are process-wide singletons, so they
    are built once instead of per request.
    """
    return AICore()
