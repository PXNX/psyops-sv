-- Military industry: three specialized factory types that tie the economy to
-- the armed forces (military-industry.config.ts).
--
-- ALTER TYPE ... ADD VALUE cannot run inside a transaction block; run each
-- statement on its own.
ALTER TYPE factory_type ADD VALUE IF NOT EXISTS 'dockyard';
ALTER TYPE factory_type ADD VALUE IF NOT EXISTS 'aviation_plant';
ALTER TYPE factory_type ADD VALUE IF NOT EXISTS 'heavy_vehicle_plant';
ALTER TYPE factory_type ADD VALUE IF NOT EXISTS 'ammunition_plant';
ALTER TYPE factory_type ADD VALUE IF NOT EXISTS 'missile_plant';
ALTER TYPE factory_type ADD VALUE IF NOT EXISTS 'radar_plant';
