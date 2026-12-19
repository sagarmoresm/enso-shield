# Aqua Sentinel

Municipal water operators must decide how to distribute limited supply when high temperatures, rainfall deficits, and distribution losses increase the risk of service shortfalls. Aqua Sentinel addresses the Smart Water Supply System for a City problem for Butibori Nagar Parishad through a software-only prototype for flow monitoring, demand forecasting, and allocation planning.

The system represents a treatment and distribution network with two illustrative reservoirs and eight consumer zones. A deterministic generator produces daily demand histories and hourly meter readings. A lightweight regression model and a weekly baseline are evaluated on a chronological holdout. Forecasts drive a daily reservoir balance and two water allocation strategies. The first distributes water proportionally. The second uses a staged policy that protects essential services, targets minimum residential coverage, and exposes unmet demand by zone under source and transport constraints.

The prototype connects operational decisions to measurable outcomes. Sustained deviations between inlet and outlet meters create inspection incidents. An interactive climate simulator varies source availability independently of rainfall and tests repair, conservation, and emergency supply. Planners can compare effects on shortages, losses, reservoir depletion, and service coverage, then export a report with the underlying assumptions.

The approach is designed for a repeatable offline demonstration and a future calibrated sensor pilot. The figures and network are synthetic, and field validation, verified infrastructure data, engineering review, and municipal approval would be required before operational use.

