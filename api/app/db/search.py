"""
Helpers for building registration search expressions.
"""


def clean_search_keywords(search_term: str) -> list[str]:
    """
    Clean a raw search term into tsquery-safe keywords.

    Non-alphanumeric tokens are dropped. If no token survives, the
    original tokens are kept so there is always something to query.
    """
    keywords = search_term.split()
    keywords_list = [k for k in keywords if k.isalnum()]
    return keywords_list or keywords


def build_registration_search_terms(search_term: str) -> tuple[str, str]:
    """
    Build the tsquery and raw query strings for a registration search.

    Cleaned keywords are OR-ed together for the tsvector query. The raw
    query preserves the original tokens for trigram similarity.

    :param search_term: Raw search text from the user.
    :returns: (combined_query, raw_query) tuple.
    """
    combined_query = " | ".join(clean_search_keywords(search_term))
    raw_query = " ".join(search_term.split())
    return combined_query, raw_query
