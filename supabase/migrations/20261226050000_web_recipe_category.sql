-- Website only: the person's own category of a recipe, such as Cookies or Wedding cakes. NULL = the website works one out from the name.
-- Additive: recipes.category, which the mobile app fills in, stays as it is.
ALTER TABLE public.web_recipe_method
  ADD COLUMN category text CHECK (btrim(category) <> '' AND char_length(category) <= 40);
COMMENT ON COLUMN public.web_recipe_method.category IS 'Website only. Her own category. NULL = worked out from the name of the recipe.';
