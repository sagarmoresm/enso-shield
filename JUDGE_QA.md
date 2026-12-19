# Judge Q&A

| Question | Answer |
|---|---|
| Why this problem? | PS 1.2 asks how a city can monitor flow and forecast demand to improve water allocation. Under shortage, a municipality needs both early warning and a clear allocation policy. |
| What is innovative? | The same water balance connects forecast demand, flow anomalies, allocation tradeoffs and conservation or repair actions. A judge can change one assumption and see the effects throughout the app. |
| Where does the data come from? | Deterministic synthetic records for weather, demand, losses and storage. The OpenStreetMap basemap is used for orientation only. |
| Why simulated data? | It enables controlled, repeatable stress tests during the hackathon without implying access to municipal records or instrumentation. |
| How does the forecast work? | The per-zone ridge model uses weather, calendar features and strictly earlier demand. It is compared against the previous week and the lower held-out MAE strategy supplies the forecast. |
| How accurate is the model? | Read the live MAE, RMSE and MAPE on Demand Forecast. Those results come from the final 73 simulated days and do not establish field accuracy. |
| How does optimisation work? | It raises essential service first, then the residential target and common and policy-specific targets, subject to source costs, demand, losses and zone capacities. |
| What happens if no water is available? | Delivery becomes zero and the requirement remains reported as unmet. Storage cannot go negative. |
| How is leakage detected? | Three successive elevated inlet–outlet balance residuals compared with a median and MAD reference trigger an inspection incident. |
| How does El Niño connect? | It provides context for investigating climate variability. The app tests hypothetical heat, rainfall and supply conditions independently. |
| How could Butibori implement it? | Establish a verified zone inventory and water balance, then pilot calibrated meters in a few zones. Validate forecast accuracy and service policies with municipal engineers before operational use. |
| How would sensors connect? | A gateway would submit timestamped inlet and outlet readings using the prototype's meter record shape. An ingestion service would validate units, authenticate devices, reject duplicate samples and preserve calibration metadata. |
| What are the limitations? | Synthetic network and observations, no calibrated hydraulics, simple storage aggregation and assumed climate and demand relationships. |
| How does it scale? | Forecasts are fitted independently by zone. Allocation uses a fixed number of linear passes. A deployment would separate time-series storage, ingestion and compute from the display. |
| What would deployment cost? | Obtain quotes after a zone audit. Multiply meter and gateway quantities by installed unit costs, then add site work, calibration, data connectivity, training, annual maintenance and contingency. Field conditions and existing equipment determine the total. |
| How does this differ from monitoring alone? | It links readings with forecast risk and gives operators a comparison of distribution and intervention choices. |
| How is distribution fair? | Caps prevent overdelivery, shared tiers split constrained capacity proportionally, and the report exposes residential target gaps and the impact on every zone. |

