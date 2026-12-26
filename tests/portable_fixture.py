"""Load the standalone HTML from disk through an in-memory Playwright route."""
from pathlib import Path

def show_export(page):
    path = Path(__file__).resolve().parents[2] / "Twiggy-Night-Kitchen.html"
    fixture = "https://twiggy.test/standalone.html"
    page.context.route(fixture, lambda route: route.fulfill(path=path, content_type="text/html"))
    page.goto(fixture)
