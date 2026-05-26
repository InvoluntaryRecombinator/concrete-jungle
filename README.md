# NYC 311 Wildlife Mapping - Technical Spike

## Objective
A frontend data-discovery prototype designed to test the viability of using the live NYC Socrata 311 API for the geospatial mapping of wildlife incidents.

## Architecture
- **Frontend:** Vanilla HTML/CSS/JS
- **Mapping:** Mapbox GL JS (Custom DOM Elements)
- **Data Source:** NYC Open Data (Socrata API via SoQL)

## Engineering Conclusions & Post-Mortem
This spike revealed critical limitations in relying on raw, client-side API fetching for government data:
1. **Data Fragmentation:** Animal identifiers are split unpredictably across `descriptor`, `complaint_type`, and `resolution_description` fields, making simple client-side string matching insufficient.
2. **Geospatial Corruption:** The dispatch system automatically injects placeholder coordinates (e.g., `[0,0]`) for missing addresses, dropping valid incidents into the ocean.
3. **Future Roadmap:** To make this viable, a backend ETL pipeline (Python) is required to fetch, scrub, normalize, and geocode the data *before* passing a clean JSON layer to the frontend.