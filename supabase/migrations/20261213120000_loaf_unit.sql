-- Loaf as a purchase / recipe unit. It only converts to itself (see lib/units.js).
ALTER TYPE public.measurement_unit ADD VALUE IF NOT EXISTS 'loaf';
