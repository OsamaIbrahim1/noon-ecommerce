import axios from "axios";
import React, { createContext } from "react";
import { API_URL } from "../config";

export let productContext = createContext();

export default function ProductContextProvider(props) {
  let headers = {
    accesstoken: "accesstoken_" + localStorage.getItem("userToken"),
  };

  async function getProductsForBrand(brandId) {
    return await axios.get(
      `${API_URL}/product/productsForSpecificBrand/${brandId}`,
      {
        headers,
      }
    );
  }
  async function getProductsForCategory(categoryId) {
    return await axios.get(
      `${API_URL}/product/getProductsCategory/${categoryId}`,
      {
        headers,
      }
    );
  }
  async function productsForSpecificBrand(brandId) {
    return await axios.get(
      `${API_URL}/product/productsForSpecificBrand/${brandId}`,
      {
        headers,
      }
    );
  }

  return (
    <productContext.Provider
      value={{
        getProductsForBrand,
        getProductsForCategory,
        productsForSpecificBrand,
      }}
    >
      {props.children}
    </productContext.Provider>
  );
}
