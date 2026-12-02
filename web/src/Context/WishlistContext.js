import axios from "axios";
import { createContext, useCallback, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { API_URL } from "../config";

export const wishlistContext = createContext({ ids: new Set(), count: 0, toggle: async () => {}, refresh: () => {}, clear: () => {} });

const headers = () => ({ accesstoken: "accesstoken_" + localStorage.getItem("userToken") });

// Keeps the ids of the logged-in customer's wishlisted products, so every product card can show its heart.
export function WishlistContextProvider({ children }) {
  const [ids, setIds] = useState([]);

  const refresh = useCallback(async () => {
    if (!localStorage.getItem("userToken")) return setIds([]);
    try {
      const { data } = await axios.get(`${API_URL}/wishlist`, { headers: headers() });
      setIds(data.ids || []);
    } catch {
      setIds([]); // staff accounts (403) and expired tokens simply have no wishlist
    }
  }, []);

  const clear = useCallback(() => setIds([]), []);

  const toggle = useCallback(
    async (productId) => {
      if (!localStorage.getItem("userToken")) {
        toast.error("Log in to save products to your wishlist");
        return;
      }
      const has = ids.includes(productId);
      try {
        const { data } = has
          ? await axios.delete(`${API_URL}/wishlist/${productId}`, { headers: headers() })
          : await axios.post(`${API_URL}/wishlist/${productId}`, null, { headers: headers() });
        setIds(data.ids || []);
        toast.success(has ? "Removed from wishlist" : "Saved to wishlist", { duration: 1500 });
      } catch (err) {
        toast.error(
          err?.response?.status === 403
            ? "Wishlists are for customer accounts"
            : err?.response?.data?.error_msg || "Could not update the wishlist"
        );
      }
    },
    [ids]
  );

  const value = useMemo(() => ({ ids: new Set(ids), count: ids.length, toggle, refresh, clear }), [ids, toggle, refresh, clear]);
  return <wishlistContext.Provider value={value}>{children}</wishlistContext.Provider>;
}
