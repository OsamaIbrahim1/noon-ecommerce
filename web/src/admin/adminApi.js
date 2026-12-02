import axios from "axios";
import { API_URL } from "../config";

// Same header format the storefront uses: `accesstoken: <TOKEN_PREFIX><jwt>`.
const headers = () => ({
  accesstoken: "accesstoken_" + localStorage.getItem("userToken"),
});

export const adminApi = {
  get: (path, params) => axios.get(`${API_URL}${path}`, { headers: headers(), params }),
  post: (path, data, params) =>
    axios.post(`${API_URL}${path}`, data, { headers: headers(), params }),
  put: (path, data, params) => axios.put(`${API_URL}${path}`, data, { headers: headers(), params }),
  patch: (path, data, params) => axios.patch(`${API_URL}${path}`, data, { headers: headers(), params }),
  delete: (path, params) => axios.delete(`${API_URL}${path}`, { headers: headers(), params }),
};

export const ADMIN_ROLES = ["admin", "superadmin"];

export const errorMessage = (err) =>
  err?.response?.data?.error_msg || err?.message || "Something went wrong";
