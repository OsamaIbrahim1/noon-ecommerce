import { useCallback, useEffect, useState } from "react";
import { adminApi } from "./adminApi";

// The API answers 404 when a category has no sub-categories (or a sub-category has no brands).
// For the forms that simply means "empty list".
const listOrEmpty = (request) =>
  request.then(({ data }) => data.data ?? []).catch(() => []);

export function useCatalog() {
  const [categories, setCategories] = useState([]);
  const [subCategories, setSubCategories] = useState([]);
  const [brands, setBrands] = useState([]);

  const loadCategories = useCallback(
    () => listOrEmpty(adminApi.get("/category/categories")).then(setCategories),
    []
  );

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const pickCategory = useCallback((categoryId) => {
    setSubCategories([]);
    setBrands([]);
    if (categoryId) listOrEmpty(adminApi.get("/category/getAllSubCategories", { categoryId })).then(setSubCategories);
  }, []);

  const pickSubCategory = useCallback((subCategoryId) => {
    setBrands([]);
    if (subCategoryId) listOrEmpty(adminApi.get(`/subCategory/getAllBrands/${subCategoryId}`)).then(setBrands);
  }, []);

  return { categories, subCategories, brands, pickCategory, pickSubCategory, reload: loadCategories };
}
