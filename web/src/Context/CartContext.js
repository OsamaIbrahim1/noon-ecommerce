import axios from "axios";
import { createContext, useEffect, useState } from "react";
import { API_URL } from "../config";

export let cartContext = createContext();

export function CartContextProvider(props) {
  const [numberOfCartItem, setnumberOfCartItem] = useState(0);

  let headers = {
    accesstoken: "accesstoken_" + localStorage.getItem("userToken"),
  };

  async function getCart() {
    // Guests have no cart: skip the request instead of triggering a 401.
    if (!localStorage.getItem("userToken")) return;
    try {
      let response = await getLoggedUserCart();
      if (response?.data?.success) {
        setnumberOfCartItem(response.data.data.products.length);
      }
    } catch (error) {
      // 401 (expired token) or empty cart must not crash the app.
      setnumberOfCartItem(0);
    }
  }

  async function addToCart(productId, quantity) {
    return await axios.post(
      `${API_URL}/cart/addProductToCart`,
      {
        productId,
        quantity,
      },
      {
        headers,
      }
    );
  }

  async function getLoggedUserCart() {
    return await axios.get(
      `${API_URL}/cart/getCartData`,
      {
        headers,
      }
    );
  }

  useEffect(() => {
    getCart();
  }, []);

  async function removeItem(productId) {
    return await axios.delete(
      `${API_URL}/cart/removeFromCart/${productId}`,
      {
        headers,
      }
    );
  }

  async function clearCart(cartId) {
    return await axios.delete(
      `${API_URL}/cart/clearCart/${cartId}`,
      { headers }
    );
  }

  return (
    <cartContext.Provider
      value={{
        setnumberOfCartItem,
        numberOfCartItem,
        addToCart,
        getLoggedUserCart,
        removeItem,
        clearCart,
      }}
    >
      {props.children}
    </cartContext.Provider>
  );
}
