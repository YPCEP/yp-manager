# Information

project = "YP Manager User Guide"
copyright = "2026, YPCEP"
author = "YPCEP"

# General configuration

extensions = ["sphinx.ext.autosectionlabel", "sphinx_design"]

exclude_patterns = ["_build"]

# Options for HTML output

html_theme = "sphinx_rtd_theme"
html_sidebars = {
    "**": ["globaltoc.html", "relations.html", "sourcelink.html", "searchbox.html"]
}
html_theme_options = {"collapse_navigation": False, "sticky_navigation": True}
html_favicon = "favicon.ico"
