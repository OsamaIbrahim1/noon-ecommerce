import axios from "axios";
import React, { createContext } from "react";
import { API_URL } from "../config";

export let userContext = createContext();

export default function UserContext(props) {
  let headers = {
    accesstoken: "accesstoken_" + localStorage.getItem("userToken"),
  };

  async function getUserData() {
    return await axios.get(
      `${API_URL}/auth/getUserData`,
      {
        headers,
      }
    );
  }

  async function deleteAccount() {
    return await axios.delete(
      `${API_URL}/auth/delete`,
      {
        headers,
      }
    );
  }
  async function changePassword(values) {
    return await axios.patch(
      `${API_URL}/auth/updatepassword`,
      values,
      {
        headers,
      }
    );
  }

 

  return (
    <userContext.Provider
      value={{ getUserData, deleteAccount, changePassword }}
    >
      {props.children}
    </userContext.Provider>
  );
}
