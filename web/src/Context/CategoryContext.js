import axios from "axios";
import React, { createContext } from "react";
import { API_URL } from "../config";

export let categoryContext = createContext();

export default function CategoryContext(props) {
  let headers = {
    accesstoken: "accesstoken_" + localStorage.getItem("userToken"),
  };

  async function getCategoryById(categoryId) {
    return await axios.get(
      `${API_URL}/category/getCategoryById/${categoryId}`,
      {
        headers,
      }
    );
  }

  return (
    <categoryContext.Provider value={{ getCategoryById }}>
      {props.children}
    </categoryContext.Provider>
  );
}
