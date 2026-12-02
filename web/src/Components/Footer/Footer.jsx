import React from 'react'
import { Link } from 'react-router-dom'

export default function Footer() {
    return <footer className="site-footer">
        <div className="container py-5">
            <div className="row g-4">
                <div className="col-lg-4">
                    <div className="brand-logo text-white mb-2">Noon<span>.</span>Store</div>
                    <p className="small mb-0" style={{ maxWidth: 320 }}>
                        Quality products, secure checkout and fast delivery across Egypt.
                    </p>
                </div>
                <div className="col-6 col-lg-2">
                    <h6>Shop</h6>
                    <Link to="/products">All products</Link>
                    <Link to="/categories">Categories</Link>
                    <Link to="/brands">Brands</Link>
                </div>
                <div className="col-6 col-lg-2">
                    <h6>Account</h6>
                    <Link to="/userProfile">My account</Link>
                    <Link to="/orders">My orders</Link>
                    <Link to="/cart">Cart</Link>
                </div>
                <div className="col-6 col-lg-2">
                    <h6>Access</h6>
                    <Link to="/login">Login</Link>
                    <Link to="/register">Register</Link>
                    <Link to="/forgetPassword">Forgot password</Link>
                </div>
                <div className="col-6 col-lg-2">
                    <h6>Contact</h6>
                    <span className="small d-block">Cairo, Egypt</span>
                    <span className="small d-block">support@noonstore.example</span>
                </div>
            </div>
        </div>
        <div className="footer-bottom text-center py-3">
            &copy; {new Date().getFullYear()} Noon Store. All rights reserved.
        </div>
    </footer>
}
