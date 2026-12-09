"""Only the public calculators page may be embedded in other websites; every other page refuses to be framed."""


def test_free_page_can_be_embedded(anon_client):
    r = anon_client.get("/free")
    assert "X-Frame-Options" not in r.headers
    assert "frame-ancestors *" in r.headers["Content-Security-Policy"]


def test_other_pages_cannot_be_framed(anon_client):
    for path in ("/", "/overview", "/free/other", "/settings"):
        r = anon_client.get(path)
        assert r.headers["X-Frame-Options"] == "DENY", path
        assert "frame-ancestors 'none'" in r.headers["Content-Security-Policy"], path
