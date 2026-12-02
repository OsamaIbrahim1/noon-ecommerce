import axios from "axios";
import React, { createContext } from "react";
import { API_URL } from "../config";

export let orderContext = createContext();

export default function OrderContextProvider(props) {
  let headers = {
    accesstoken: "accesstoken_" + localStorage.getItem("userToken"),
  };

  async function getOrderDetails(orderId) {
    return await axios.get(
      `${API_URL}/order/getOrderById/${orderId}`,
      {
        headers,
      }
    );
  }

  async function convertCartToOrder(values) {
    return await axios.post(
      `${API_URL}/order/convertCartToOrder`,
      values,
      {
        headers,
      }
    );
  }

  async function getAllOrdersUser() {
    return await axios.get(
      `${API_URL}/order/getAllOrders`,
      {
        headers,
      }
    );
  }

  async function onlinePayment(orderId) {
    return await axios.post(
      `${API_URL}/order/payWithStripe/${orderId}`,
      {},
      {
        headers,
      }
    );
  }

  async function paymobPayment(orderId) {
    return await axios.post(
      `${API_URL}/order/payWithPaymob/${orderId}`,
      {},
      {
        headers,
      }
    );
  }

  return (
    <orderContext.Provider
      value={{
        convertCartToOrder,
        getOrderDetails,
        getAllOrdersUser,
        onlinePayment,
        paymobPayment,
      }}
    >
      {props.children}
    </orderContext.Provider>
  );
}
