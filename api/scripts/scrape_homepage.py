"""
Script to scrape our homepage, for use in the knowledge base.
You will need to `pip install bs4` for this to work.
Files are outputted to ./data/scraped/
"""

import json
import os
import re
import time

import requests
from bs4 import BeautifulSoup

ROOT_URL = "https://byums-mentoring.byu.edu/"

# Required to not get blocked.
USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/145.0.0.0 Safari/537.36"
)

BAN_LIST = [
    "https://byums-mentoring.byu.edu/testimonials/",
    "https://byums-mentoring.byu.edu/opt-out-preferences/",
    "https://byums-mentoring.byu.edu/privacy-policy/",
    "https://byums-mentoring.byu.edu/terms-conditions/",
]


def download_page(url: str):
    response = requests.get(url, headers={"User-Agent": USER_AGENT})
    if not response.ok:
        raise RuntimeError(f"Unable to download page: {url}: {response.text}")

    return response.text


def scrape_page(url: str, searched_urls: list[str]):
    print(f"Scraping page: {url}")

    content = download_page(url)
    soup = BeautifulSoup(content, "html.parser")

    searched_urls.append(url)

    # Find content.
    outputs = {}
    for div in soup.find_all(
        re.compile("(div)|(li)")
    ):  # li sometimes used in accordions.
        # Look for divs with immediate header and p children.
        header = div.find(re.compile(r"h."))
        paragraphs = div.find_all("p")
        if not header or len(paragraphs) < 1:
            continue

        name = f"{url} - {header.text}"
        content = ""
        for p in paragraphs:
            # Convert links to markdown.
            for link in p.find_all("a"):
                href = link.get("href")
                new_link = soup.new_tag("span")
                new_link.string = f"[{link.text}]({href})"
                link.replace_with(new_link)
            content += p.text + "\n"

        # If we get a duplicate, skip.
        if name in outputs:
            continue

        outputs[name] = content

    safe_url = "home_" + url.replace(ROOT_URL, "").replace("/", "_")
    with open(f"data/scraped/{safe_url}.json", "w") as f:
        json.dump(outputs, f, indent=4)

    # Find links and recurse.
    links = soup.find_all("a")
    for link in links:
        if not link.has_attr("href"):
            continue

        href = link["href"]

        # Explicit blacklist.
        if href in BAN_LIST:
            continue

        # Don't repeat pages.
        if href in searched_urls:
            continue

        # Stay in domain.
        if not href.startswith(ROOT_URL):
            continue

        # Skip files and query params.
        if re.match(r"[.?#].*$", href.split("/")[-1]):
            continue

        time.sleep(0.2)  # Respect server, even though its our own.

        scrape_page(href, searched_urls)


def main():
    os.makedirs("data/scraped", exist_ok=True)
    scrape_page(ROOT_URL, [])


if __name__ == "__main__":
    main()
