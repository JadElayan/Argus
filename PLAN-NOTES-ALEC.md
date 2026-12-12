# Proposed changes to PLAN.md (Alec)

For Jad and the team to review. Nothing here changes main; if we agree, we fold these into PLAN.md.

**Team:** Alec, Landon, Charlie, Jad.

## 1. Evacuate only on an official order
PLAN.md says Evacuate when modeled wildfire, hurricane or flood risk is 70% or more. A demo model shouldn't tell people to leave.
- Evacuate: only when an official alert or order says to leave (NWS "Evacuation Immediate", or a county or sheriff order we can link), and say which zones.
- Prepare: high modeled risk, or any watch or warning in effect.
- Stay: everything else.

## 2. Percentages only where a source gives one
PLAN.md says the per-hazard percentages come from a demo model. Judges will ask where a number comes from.
- Show a percentage only when the source publishes a probability (NWS chance of rain, Hurricane Center wind-speed probabilities).
- Otherwise show a 0 to 100 risk score and list what it is built from.

## 3. Real owners on each track
Replace "Teammate 2" and "Teammate 3" with names, one owner per track and file set. Each person works on their own branch (for example `alec/...`), and we check each other's branches often.

## 4. Explain the call
This is the pitch against Apple and Google Maps.
- Say what a Watch means versus a Warning.
- Show how sure the Weather Service is, using its own certainty field: Observed; Likely means over about 50%; Possible means 50% or less. That's the answer to "the flood warning that turned into one day of rain."
- Add two free feeds with no key so the hurricane and smoke scores have sources:
  - National Hurricane Center active storms: https://www.nhc.noaa.gov/CurrentStorms.json
  - Open-Meteo air quality (US AQI): https://air-quality-api.open-meteo.com/v1/air-quality

## Checked facts for the Milton replay
- NHC Advisory 16, 10 PM CDT Oct 8, 2024: Category 5, 160 mph; hurricane and storm surge warnings including Tampa Bay; 10 to 15 ft of surge if the peak hits at high tide; landfall expected Wednesday night. https://www.nhc.noaa.gov/archive/2024/al14/al142024.public.016.shtml
- Hillsborough County, Oct 7, 2024: mandatory evacuation for Zones A and B and all mobile and manufactured homes, from 2:30 PM Oct 7, be somewhere safe by 7 AM Oct 9. Storm line (833) 427-8676. https://hcfl.gov/newsroom/2024/10/07/hillsborough-county-issues-mandatory-evacuation-for-zones-a-and-b-and-all-mobile-and-manufactured-homes-ahead-of-hurricane-milton
- Hillsborough County, Oct 8, 2024: two more shelters opened (Reddick Elementary, Steinbrenner High, pet friendly). https://hcfl.gov/newsroom/2024/10/08/hillsborough-county-opens-two-more-shelters-ahead-of-hurricane-milton
