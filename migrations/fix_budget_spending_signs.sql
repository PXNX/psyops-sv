-- Treasury spending must be recorded as a negative amount; the statement
-- classifies income vs. expense by sign. Several services wrote their costs
-- as positive numbers, so old rows showed spending as income. Every row of
-- these types is spending, so flip the positive ones.
UPDATE government_budget_transactions
  SET amount = -amount
  WHERE amount > 0
    AND transaction_type IN (
      'military', 'construction', 'supply_convoy', 'infrastructure_repair',
      'emergency_rationing', 'satellite_launch', 'space_operation',
      'smuggling_route', 'naval_operation', 'trade_lane', 'zone_closure',
      'ai_research', 'research'
    );
