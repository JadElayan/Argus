# Argus: see the risk, and why

Hackathon: **Ready for Anything**. Submission is due at 1 PM PT, presentation around 2 PM.

**What it is:** a US-only disaster risk map. Type an address to get probability risk scores (storms and hurricanes, heat, wildfire and smoke, flood, earthquakes, outages, road closures), a Stay, Prepare or Evacuate call based on thresholds, receipts (every score lists its sources with links and timestamps), one combined alerts and news feed, nearby help (shelters, cooling centers, hotlines, safe routes), and no address storage.

**Why not Apple or Google Maps:** they say *that* there's a risk. Argus shows *why*, with sources, confidence, and when it peaks and ends.

**Demo plan:** hybrid. Real geocoding, NWS alerts and USGS earthquakes when hosted; risk numbers come from a demo model and are labeled. Modes:
- **This week:** simulated typical-December hazards on both coasts, plus live NWS/USGS overlays when hosted.
- **Replay: Airport Fire (OC, Sept 9-11 2024)**
- **Replay: Hurricane Milton (Oct 2024)**
- **Replay: Ridgecrest earthquake (July 2019)**

Replays use real event facts with source links and timestamps; the scores are modeled. The limits section says outage and road data come from news reports that can be hours old.

**Design:** dark, scientific, news-style map with only the US interactive. Animated hazards with simple science-style emblems, a semi-transparent left panel that turns solid on hover, and the mascot Argus, an original blue guardian with bunny-like ears.

**Stack:** static site (index.html + css/ + js/ + data/), Nominatim, NWS api.weather.gov, USGS quakes, hosted on Vercel or GitHub Pages. No build step.

Run locally: `python3 -m http.server` in this folder, then open http://localhost:8000.

**Team split:** see [PLAN.md](PLAN.md). Work on a side branch per track and open small PRs into `main`.
