import logging

import pytest
from app.exceptions import ForbiddenError
from app.services.ai.agents.tool_errors import (
    _convert_tool_error,
    tool_error_hooks,
)
from fastapi import HTTPException
from pydantic_ai import Agent, ToolFailed
from pydantic_ai.messages import (
    ModelMessage,
    ModelResponse,
    TextPart,
    ToolCallPart,
    ToolReturnPart,
)
from pydantic_ai.models.function import AgentInfo, FunctionModel


def _tool_call() -> ToolCallPart:
    return ToolCallPart(tool_name="failing_tool", args={})


@pytest.mark.asyncio
async def test_http_exception_becomes_failed_tool_result():
    """
    An HTTP error from a tool should become a failed result for the model
    without leaking the original detail.
    """

    with pytest.raises(ToolFailed) as raised:
        await _convert_tool_error(
            None,
            call=_tool_call(),
            tool_def=None,
            args={},
            error=HTTPException(status_code=403, detail="Forbidden for user 123"),
        )

    assert "permission" in raised.value.message.lower()
    assert "Forbidden for user 123" not in raised.value.message


@pytest.mark.asyncio
async def test_domain_exception_becomes_failed_tool_result():
    """
    Domain errors raised by repositories should also be reported to the model.
    """

    with pytest.raises(ToolFailed) as raised:
        await _convert_tool_error(
            None,
            call=_tool_call(),
            tool_def=None,
            args={},
            error=ForbiddenError("Forbidden for user 123"),
        )

    assert "permission" in raised.value.message.lower()
    assert "Forbidden for user 123" not in raised.value.message


@pytest.mark.asyncio
async def test_http_exception_is_logged(caplog):
    """
    The tool name and status should be logged for debugging.
    """

    with caplog.at_level(logging.WARNING):
        with pytest.raises(ToolFailed):
            await _convert_tool_error(
                None,
                call=_tool_call(),
                tool_def=None,
                args={},
                error=HTTPException(status_code=404, detail="Missing"),
            )

    assert "failing_tool" in caplog.text
    assert "404" in caplog.text


@pytest.mark.asyncio
async def test_unexpected_exception_propagates():
    """
    Errors that are not HTTP or domain errors should still abort the run.
    """

    error = RuntimeError("boom")

    with pytest.raises(RuntimeError) as raised:
        await _convert_tool_error(
            None,
            call=_tool_call(),
            tool_def=None,
            args={},
            error=error,
        )

    assert raised.value is error


def test_agent_reports_http_tool_error_to_model():
    """
    A tool that raises an HTTP error should let the model respond to the user.
    """

    tool_returns: list[ToolReturnPart] = []
    call_count = 0

    def model_fn(messages: list[ModelMessage], info: AgentInfo) -> ModelResponse:
        nonlocal call_count
        call_count += 1

        # The first step asks for the failing tool, then the second responds.
        if call_count == 1:
            return ModelResponse(parts=[ToolCallPart("failing_tool", {})])

        for message in messages:
            for part in message.parts:
                if isinstance(part, ToolReturnPart):
                    tool_returns.append(part)

        return ModelResponse(parts=[TextPart("I could not access that information.")])

    agent = Agent(
        FunctionModel(model_fn),
        output_type=str,
        capabilities=[tool_error_hooks()],
    )

    @agent.tool_plain
    def failing_tool() -> str:
        """A tool that always fails."""
        raise HTTPException(status_code=403, detail="Forbidden for user 123")

    result = agent.run_sync("Find the information.")

    assert result.output == "I could not access that information."
    assert tool_returns, "The model should receive the failed tool result."
    assert tool_returns[-1].outcome == "failed"
    assert "permission" in str(tool_returns[-1].content).lower()
    assert "Forbidden for user 123" not in str(tool_returns[-1].content)
