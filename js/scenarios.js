/* Argus scenarios. Owner: Data track.
   Event fields: n name, t short tag, k main hazard, c [lat,lon] or tr (track, one point per day),
   r radius km (number or per-day array), p 7-day intensity profile, hz hazard weights,
   m extra marker points [[lat,lon,label]], roads closures, dest safe destinations.
   Replay facts (feed) are real, from public reports; scores are modeled. */
window.A = window.A || {};
(function () {
  const W = (u, n) => ({ u, n });
  const WIKI = s => W('https://en.wikipedia.org/wiki/' + s, 'Wikipedia');
  const NHC = W('https://www.nhc.noaa.gov/data/tcr/AL142024_Milton.pdf', 'NHC report');
  const CALF = W('https://www.fire.ca.gov/incidents/2024/9/9/airport-fire', 'CAL FIRE');
  const today = new Date(); today.setHours(12, 0, 0, 0);

  A.SC = [
    {
      /* Right now: no invented events. Only live NWS alerts and USGS quakes move the score. */
      id: 'week', n: 'Right now', kind: 'live', d0: today, m: today.getMonth(), start: 'Irvine, CA', zoom: 5,
      banner: null,
      ev: [],
      facts: null
    },
    {
      id: 'airport', n: 'Airport Fire 2024', kind: 'replay', d0: new Date(2024, 8, 8, 12), m: 8, start: 'Rancho Santa Margarita, CA', zoom: 8,
      banner: 'Replay of real events, Sept 8 to 14, 2024. Facts and links are real; risk scores are modeled.',
      ev: [
        { n: 'Airport Fire', t: 'Airport Fire', k: 'fire', c: [33.67, -117.52], r: 32, p: [.35, .97, 1, .92, .6, .4, .3], hz: { fire: .97, smoke: .85, power: .55 },
          m: [[33.705, -117.57, 'Ignition, Trabuco Canyon']],
          /* Approximate growth at noon each day (Sep 8 to 14), after CAL FIRE updates: starts 1:21 PM Sep 9, ~23,500 acres by Sep 11; it ran east into Riverside County. */
          fire: { ig: [33.705, -117.57], acres: [0, 0, 10000, 22000, 23300, 23500, 23526], to: [70, 70, 70, 75, 80, 80, 80], mph: [10, 15, 18, 12, 8, 6, 6], smoke: [40, 40, 35, 30, 30, 30, 30] },
          roads: ['SR-74 Ortega Hwy closed between San Juan Capistrano and Lake Elsinore', 'Trabuco Canyon Rd and Live Oak Canyon Rd closed', 'Santiago Canyon Rd: closures at times'],
          dest: 'west toward Mission Viejo and the coast' },
        { n: 'Bridge Fire', t: 'Bridge Fire', k: 'fire', c: [34.3, -117.68], r: 30, p: [.9, 1, 1, .9, .6, .4, .3], hz: { fire: .9, smoke: .8 }, roads: ['SR-2 Angeles Crest Hwy closed', 'Wrightwood area roads closed'], dest: 'south toward the valley' },
        { n: 'Line Fire', t: 'Line Fire', k: 'fire', c: [34.17, -117.12], r: 28, p: [1, 1, .9, .8, .6, .4, .3], hz: { fire: .88, smoke: .8 }, roads: ['SR-330 and SR-38 closed into the mountains'], dest: 'south toward Redlands' },
        { n: 'Wildfire smoke over the Inland Empire and OC', t: 'Smoke plume', k: 'smoke', quiet: 1, c: [33.85, -117.45], r: 110, p: [.5, .8, 1, .9, .6, .4, .3], hz: { smoke: .78 } },
        { n: 'September heat wave', t: 'Heat wave', k: 'heat', quiet: 1, c: [34.0, -117.3], r: 240, p: [1, .9, .7, .35, .2, .1, .1], hz: { heat: .9, power: .35 } }
      ],
      /* Official evacuation orders. Only these may trigger Evacuate. */
      orders: [
        { s: 'Orange County Sheriff', area: 'Trabuco Canyon, Rose Canyon and nearby canyon communities', t: new Date(2024, 8, 9, 15, 0), when: 'Sep 9, afternoon', c: [33.672, -117.565], r: 4.5, l: CALF, hz: 'fire' },
        { s: 'Riverside County', area: 'El Cariso Village and areas near Lake Elsinore', t: new Date(2024, 8, 10, 14, 0), when: 'Sep 10', c: [33.655, -117.41], r: 8, l: CALF, hz: 'fire' }
      ],
      people: [
        { t: 1.15, text: 'Huge smoke column over Trabuco Canyon, ash falling in RSM', source: 'Reddit', kind: 'fire', la: 33.645, lo: -117.6, yes: 31, no: 2, sample: true },
        { t: 1.3, text: 'Ortega Hwy blocked at the county line, turning everyone around', source: 'X', kind: 'roads', la: 33.6, lo: -117.45, yes: 18, no: 1, sample: true },
        { t: 2.2, text: 'Air smells like smoke all the way to Irvine', source: 'Instagram', kind: 'smoke', la: 33.684, lo: -117.826, yes: 44, no: 6, sample: true }
      ],
      facts: [
        { d: 'Sep 5-10', s: 'NWS San Diego', t: 'Excessive heat warnings across inland Southern California', b: 'A long September heat wave dries out brush across the region.', l: W('https://www.weather.gov/sgx/', 'NWS San Diego'), k: 'heat' },
        { d: 'Sep 8', s: 'Angeles National Forest', t: 'Bridge Fire starts, later spreads into Wrightwood', b: 'One of three large fires burning around the LA basin at once.', l: WIKI('Bridge_Fire'), k: 'fire' },
        { d: 'Sep 9, 1:21 PM', s: 'CAL FIRE', t: 'Airport Fire starts in Trabuco Canyon', b: 'The fire grows fast in steep, dry terrain in the Cleveland National Forest.', l: CALF, k: 'fire' },
        { d: 'Sep 9', s: 'OC Sheriff', t: 'Evacuation orders for Trabuco Canyon communities', b: 'Orders and warnings expand as the fire moves toward Riverside County.', l: WIKI('Airport_Fire'), k: 'fire' },
        { d: 'Sep 9', s: 'Caltrans', t: 'Ortega Highway (SR-74) closed', b: 'The main route between south OC and Lake Elsinore shuts down.', l: W('https://quickmap.dot.ca.gov', 'Caltrans QuickMap'), k: 'roads' },
        { d: 'Sep 10', s: 'Riverside County', t: 'Fire crosses into Riverside County; evacuations near Lake Elsinore and El Cariso', b: 'The Airport Fire passes 20,000 acres.', l: WIKI('Airport_Fire'), k: 'fire' },
        { d: 'Sep 10', s: 'OC Public Works', t: 'County says its crew’s equipment likely sparked the fire', b: 'Workers moving boulders near Trabuco Creek Road. CAL FIRE lists the cause as equipment.', l: CALF, k: 'fire' },
        { d: 'Sep 10-11', s: 'South Coast AQMD', t: 'Smoke advisory across Orange and Riverside counties', b: 'Unhealthy air downwind of the fires; ash falls across south OC.', l: W('https://www.aqmd.gov', 'South Coast AQMD'), k: 'smoke' },
        { d: 'Sep 11', s: 'NWS San Diego', t: 'Cooler, more humid air helps crews', b: 'Containment begins to grow. Final size 23,526 acres; 160 structures destroyed and 34 damaged.', l: CALF, k: 'fire' }
      ]
    },
    {
      /* Prediction demo: a SIMULATED hurricane (not a real storm). Shows how Argus would forecast it day by day:
         50 simulated forecast runs fan out from the storm and narrow as it gets closer (asOf: odds use only what was known that day). */
      id: 'predict', n: 'Hurricane prediction demo', kind: 'replay', sim: true, asOf: true, d0: new Date(2027, 7, 23, 12), m: 7, start: 'Galveston, TX', zoom: 2.4,
      banner: 'Simulated hurricane, not a real storm. Watch how Argus forecasts it day by day from 50 forecast runs, and how the advice changes.',
      ev: [
        { n: 'Hurricane Nova (simulated)', t: 'Nova', k: 'storm', ens: 50,
          tr: [[20.5, -85.8], [22.4, -88.0], [24.3, -90.4], [26.2, -92.5], [28.3, -94.1], [30.6, -95.4], [33.0, -95.8]],
          r: [110, 140, 175, 210, 235, 190, 110], w: [35, 50, 80, 110, 125, 70, 30],
          rad: [[[60, 50, 30, 40], null, null], [[90, 70, 50, 70], [30, 25, 15, 20], null], [[120, 100, 70, 100], [50, 40, 30, 40], [30, 25, 15, 20]],
            [[150, 130, 90, 130], [70, 60, 40, 60], [45, 40, 25, 35]], [[170, 150, 100, 150], [80, 70, 50, 70], [55, 50, 30, 45]], [[140, 120, 80, 110], [60, 50, 30, 40], [30, 25, 0, 15]], [[80, 70, 40, 60], null, null]],
          p: [.3, .5, .7, .9, 1, .6, .2], hz: { storm: 1, flood: .85, power: .9, severe: .5 },
          roads: ['I-45 northbound contraflow out of Galveston (simulated)', 'Bolivar ferry suspended (simulated)'],
          dest: 'inland and north, toward Huntsville or Austin, away from the coast and the storm’s right side' }
      ],
      orders: [
        { s: 'Galveston County (simulated)', area: 'Galveston Island and Bolivar Peninsula', t: new Date(2027, 7, 26, 14, 0), c: [29.3, -94.8], r: 35, l: W('https://www.nhc.noaa.gov/aboutcone.shtml', 'How hurricane forecasts work (NHC)'), hz: 'storm' }
      ],
      facts: [
        { d: 'Aug 23', s: 'Simulated', t: 'A disturbance forms in the western Caribbean', b: 'Forecast runs spread widely: some go to Mexico, some to Louisiana. Most say Stay for Galveston.', l: W('https://www.nhc.noaa.gov/aboutcone.shtml', 'About the forecast cone (NHC)'), k: 'storm' },
        { d: 'Aug 24', s: 'Simulated', t: 'Tropical Storm Nova: more runs point at the upper Texas coast', b: 'The chance of hurricane winds at Galveston passes 30%. Argus switches to Prepare, more than three days before landfall.', l: W('https://www.nhc.noaa.gov/aboutcone.shtml', 'About the forecast cone (NHC)'), k: 'storm' },
        { d: 'Aug 25', s: 'Simulated', t: 'Nova becomes a hurricane over the warm Gulf', b: 'The runs narrow toward Galveston and Houston. Time to get supplies and plan where to go.', l: W('https://www.nhc.noaa.gov/aboutcone.shtml', 'About the forecast cone (NHC)'), k: 'storm' },
        { d: 'Aug 26, 2 PM', s: 'Galveston County (simulated)', t: 'Mandatory evacuation for Galveston Island', b: 'Argus switches to Evacuate only because an official order now covers the address.', l: W('https://www.ready.gov/hurricanes', 'Ready.gov: hurricanes'), k: 'storm' },
        { d: 'Aug 27, night', s: 'Simulated', t: 'Landfall near Galveston as a Category 3', b: 'Hurricane winds, storm surge and heavy rain along the coast and inland to Houston.', l: W('https://www.ready.gov/hurricanes', 'Ready.gov: hurricanes'), k: 'storm' }
      ]
    },
    {
      id: 'milton', n: 'Milton 2024', kind: 'replay', d0: new Date(2024, 9, 6, 12), m: 9, start: 'Tampa, FL', zoom: 2.6,
      banner: 'Replay of real events, Oct 6 to 12, 2024. Track from the NHC best track; risk scores are modeled.',
      ev: [
        { n: 'Hurricane Milton', t: 'Milton', k: 'storm', tr: [[22.5, -94.8], [21.8, -92.2], [22.5, -88.8], [25.0, -84.8], [29.0, -79.5], [29.5, -69.3], [29.8, -64.5]] /* Oct 6-11 NHC best track at 12 UTC; Oct 12 point extends the path past dissipation (00 UTC Oct 12) */, r: [210, 220, 230, 250, 240, 220, 200],
          /* Max wind (kt) and wind radii (nm, NE/SE/SW/NW for 34/50/64 kt) at 12 UTC each day: approximate, after the NHC report (AL142024). */
          w: [60, 140, 125, 120, 70, 55, 45],
          rad: [[[70, 60, 40, 60], [30, 25, 0, 20], null], [[80, 70, 50, 70], [40, 35, 25, 30], [25, 20, 15, 20]], [[110, 90, 70, 100], [50, 40, 30, 45], [30, 25, 20, 25]],
            [[150, 120, 100, 180], [70, 60, 50, 80], [45, 35, 30, 45]], [[200, 160, 120, 220], [90, 70, 40, 90], [40, 30, 0, 20]], [[220, 180, 120, 200], [90, 60, 0, 60], null], [[200, 160, 100, 180], null, null]],
          p: [.75, 1, .95, .9, .6, .4, .3], hz: { storm: .98, flood: .88, power: .92, severe: .55 },
          m: [[27.2, -82.5, 'Landfall, Siesta Key']],
          roads: ['Sunshine Skyway Bridge (I-275) closed', 'Howard Frankland and Gandy bridges closed', 'I-75 and I-4 eastbound jammed with evacuees'],
          dest: 'inland and north, away from the coast and the storm’s right side' }
      ],
      /* Official evacuation orders. Only these may trigger Evacuate. t is local time; c and r roughly cover the zones. */
      orders: [
        { s: 'Hillsborough County', area: 'Zones A and B and all mobile homes', t: new Date(2024, 9, 7, 14, 30), c: [27.9, -82.5], r: 25, l: W('https://hcfl.gov/newsroom/2024/10/07/hillsborough-county-issues-mandatory-evacuation-for-zones-a-and-b-and-all-mobile-and-manufactured-homes-ahead-of-hurricane-milton', 'Hillsborough County'), hz: 'storm' }
      ],
      /* Sample posts for What people are saying in this replay: invented examples, always shown as samples. */
      people: [
        { t: 1.3, text: 'Gas lines on Dale Mabry wrapping around the block', source: 'Reddit', kind: 'roads', la: 27.95, lo: -82.506, yes: 27, no: 3, sample: true },
        { t: 2.4, text: 'I-75 north barely moving past Wesley Chapel', source: 'X', kind: 'roads', la: 28.24, lo: -82.35, yes: 52, no: 4, sample: true },
        { t: 3.3, text: 'Water over Bayshore Blvd', source: 'Reddit', kind: 'flood', la: 27.92, lo: -82.48, yes: 12, no: 2, sample: true }
      ],
      facts: [
        { d: 'Oct 5', s: 'National Hurricane Center', t: 'Milton forms in the southwest Gulf of Mexico', b: 'Forecasts point it toward Florida’s west coast.', l: W('https://www.nhc.noaa.gov/data/tcr/AL142024_Milton.pdf', 'NHC report'), k: 'storm' },
        { d: 'Oct 7', s: 'National Hurricane Center', t: 'Milton peaks as a Category 5: 155 kt (about 180 mph), 895 mb', b: 'Peak on the afternoon of Oct 7, after one of the fastest intensifications on record in the Gulf.', l: NHC, k: 'storm' },
        { d: 'Oct 7, 2:30 PM', s: 'Hillsborough County', t: 'Evacuation order: Zones A, B and all mobile homes', b: 'Pinellas and Pasco counties order Zones A to C to evacuate.', l: W('https://hcfl.gov/newsroom/2024/10/07/hillsborough-county-issues-mandatory-evacuation-for-zones-a-and-b-and-all-mobile-and-manufactured-homes-ahead-of-hurricane-milton', 'Hillsborough County'), k: 'storm' },
        { d: 'Oct 8, 10 PM CDT', s: 'National Hurricane Center', t: 'Advisory 16: hurricane and storm surge warnings for Tampa Bay', b: 'Storm surge of 10 to 15 ft possible in Tampa Bay.', l: NHC, k: 'storm' },
        { d: 'Oct 8', s: 'Florida counties', t: 'Mandatory evacuations across Tampa Bay coastal zones', b: 'Millions are told to leave low-lying areas.', l: WIKI('Hurricane_Milton'), k: 'storm' },
        { d: 'Oct 9', s: 'Florida Highway Patrol', t: 'Tampa Bay bridges close as winds rise', b: 'Sunshine Skyway and other bridges shut before landfall.', l: WIKI('Hurricane_Milton'), k: 'roads' },
        { d: 'Oct 9', s: 'NWS', t: 'Tornado outbreak across South and Central Florida', b: '45 tornadoes on land ahead of the storm, a record for Florida.', l: NHC, k: 'severe' },
        { d: 'Oct 9, ~8:30 PM', s: 'National Hurricane Center', t: 'Landfall near Siesta Key as a Category 3', b: 'Sustained winds near 100 kt (about 115 mph).', l: NHC, k: 'storm' },
        { d: 'Oct 10', s: 'NWS Tampa Bay', t: 'Extreme rain in St. Petersburg', b: '20.40 inches at one gauge near St. Petersburg, a once-in-a-thousand-years total for the area.', l: NHC, k: 'flood' },
        { d: 'Oct 10', s: 'Florida utilities', t: 'More than 3 million customers without power', b: 'Outages stretch across the peninsula.', l: WIKI('Hurricane_Milton'), k: 'power' }
      ]
    },
    {
      id: 'ridge', n: 'Ridgecrest 2019', kind: 'replay', d0: new Date(2019, 6, 4, 12), m: 6, start: 'Ridgecrest, CA', zoom: 6,
      banner: 'Replay of real events, July 4 to 10, 2019. Earthquakes can’t be predicted; Argus shows aftershock risk, which USGS does forecast.',
      ev: [
        { n: 'Ridgecrest earthquake sequence', t: 'M7.1 Ridgecrest', k: 'quake', c: [35.77, -117.6], r: 70, p: [.95, 1, .75, .55, .45, .38, .32], hz: { quake: .97, power: .55, fire: .2 },
          m: [[35.705, -117.504, 'M6.4, Jul 4']],
          roads: ['SR-178 near Trona: cracked pavement, closed', 'Local roads in Ridgecrest: inspections'], dest: 'open ground, away from damaged buildings' }
      ],
      orders: [],
      people: [
        { t: 0.05, text: 'Shaking felt hard in Ridgecrest, stuff off the shelves', source: 'Reddit', kind: 'quake', la: 35.623, lo: -117.671, yes: 64, no: 1, sample: true },
        { t: 1.4, text: 'Gas smell near Trona Rd after the big one', source: 'X', kind: 'fire', la: 35.7, lo: -117.6, yes: 9, no: 3, sample: true }
      ],
      facts: [
        { d: 'Jul 4, 10:33 AM', s: 'USGS', t: 'M6.4 earthquake near Ridgecrest', b: 'Felt across Southern California and Las Vegas. USGS event ci38443183.', l: W('https://earthquake.usgs.gov/earthquakes/eventpage/ci38443183', 'USGS event page'), k: 'quake' },
        { d: 'Jul 4', s: 'USGS', t: 'Aftershock forecast issued', b: 'USGS warns of a small chance of an even larger quake in the coming days.', l: W('https://earthquake.usgs.gov/earthquakes/eventpage/ci38457511', 'USGS event page'), k: 'quake' },
        { d: 'Jul 5, 8:19 PM', s: 'USGS', t: 'M7.1 mainshock, the largest in Southern California in 20 years', b: 'The M6.4 turns out to have been a foreshock. USGS event ci38457511.', l: W('https://earthquake.usgs.gov/earthquakes/eventpage/ci38457511', 'USGS event page'), k: 'quake' },
        { d: 'Jul 5-6', s: 'Kern County Fire', t: 'Fires and gas leaks in Ridgecrest and Trona', b: 'Several structure fires after the M7.1.', l: WIKI('2019_Ridgecrest_earthquakes'), k: 'fire' },
        { d: 'Jul 6', s: 'Caltrans', t: 'SR-178 closed near Trona after the road cracked', b: 'Crews inspect roads and bridges across the region.', l: W('https://quickmap.dot.ca.gov', 'Caltrans QuickMap'), k: 'roads' },
        { d: 'Jul 6', s: 'US Navy', t: 'Naval Air Weapons Station China Lake heavily damaged', b: 'The base is declared not mission capable.', l: WIKI('2019_Ridgecrest_earthquakes'), k: 'quake' },
        { d: 'Jul 4-10', s: 'USGS', t: 'Thousands of aftershocks over the week', b: 'Odds of a strong aftershock fall day by day, as forecast.', l: WIKI('2019_Ridgecrest_earthquakes'), k: 'quake' }
      ]
    }
  ];
})();
