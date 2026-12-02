import React, { useContext, useEffect, useState } from 'react'
import axios from 'axios'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { cartContext } from '../../Context/CartContext'
import { wishlistContext } from '../../Context/WishlistContext'
import { API_URL } from '../../config'
import { ADMIN_ROLES } from '../../admin/adminApi'
import ThemeToggle from '../../theme/ThemeToggle'

export default function Navbar({ userData, logout }) {
    const { numberOfCartItem } = useContext(cartContext)
    const { count: wishCount, refresh: refreshWishlist, clear: clearWishlist } = useContext(wishlistContext)
    const navigate = useNavigate()
    const [query, setQuery] = useState('')
    const [isAdmin, setIsAdmin] = useState(false)

    // The role comes from the API (not from the token the browser holds), so it cannot be faked.
    // The API re-checks it on every admin request anyway; this only decides whether to show the button.
    useEffect(() => {
        if (!userData) {
            setIsAdmin(false)
            return
        }
        axios
            .get(`${API_URL}/auth/getUserData`, {
                headers: { accesstoken: 'accesstoken_' + localStorage.getItem('userToken') },
            })
            .then(({ data }) => setIsAdmin(ADMIN_ROLES.includes(data?.data?.role)))
            .catch(() => setIsAdmin(false))
    }, [userData])

    // The wishlist hearts follow the logged-in user (also right after login / logout without a page reload).
    useEffect(() => {
        if (userData) refreshWishlist()
        else clearWishlist()
    }, [userData, refreshWishlist, clearWishlist])

    function search(e) {
        e.preventDefault()
        const q = query.trim()
        navigate(q ? `/products?q=${encodeURIComponent(q)}` : '/products')
    }

    const link = ({ isActive }) => 'nav-link' + (isActive ? ' active' : '')

    return <nav className="navbar app-navbar sticky-top navbar-expand-lg">
        <div className="container">
            <Link className="navbar-brand brand-logo" to="/">Noon<span>.</span>Store</Link>

            <button
                className="navbar-toggler border-0"
                type="button"
                data-bs-toggle="collapse"
                data-bs-target="#collapsibleNavId"
                aria-controls="collapsibleNavId"
                aria-expanded="false"
                aria-label="Toggle navigation"
            >
                <span className="navbar-toggler-icon"></span>
            </button>

            <div className="collapse navbar-collapse" id="collapsibleNavId">
                {userData !== null ? <ul className="navbar-nav me-auto mt-2 mt-lg-0 gap-lg-1">
                    <li className="nav-item"><NavLink end className={link} to="/">Home</NavLink></li>
                    <li className="nav-item"><NavLink className={link} to="/products">Products</NavLink></li>
                    <li className="nav-item"><NavLink className={link} to="/categories">Categories</NavLink></li>
                    <li className="nav-item"><NavLink className={link} to="/brands">Brands</NavLink></li>
                    <li className="nav-item"><NavLink className={link} to="/orders">Orders</NavLink></li>
                </ul> : <span className="me-auto"></span>}

                <div className="d-flex flex-column flex-lg-row align-items-lg-center gap-2 mt-3 mt-lg-0">
                    {userData !== null && <form className="search-box" role="search" onSubmit={search}>
                        <input
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            type="search"
                            placeholder="Search products…"
                            aria-label="Search products"
                        />
                        <button type="submit" aria-label="Search"><i className="fa-solid fa-magnifying-glass"></i></button>
                    </form>}

                    <div className="d-flex align-items-center gap-2">
                        <ThemeToggle />

                        {userData === null ? <>
                            <Link className="btn btn-sm bg-outline-main px-3" to="/login">Login</Link>
                            <Link className="btn btn-sm bg-main px-3" to="/register">Register</Link>
                        </> : <>
                            {isAdmin && <Link className="btn btn-sm btn-dashboard px-3" to="/admin">
                                <i className="fa-solid fa-gauge-high me-2"></i>Dashboard
                            </Link>}
                            <Link className="btn btn-icon position-relative" to="/wishlist" aria-label="Wishlist">
                                <i className="fa-solid fa-heart"></i>
                                {wishCount > 0 && <span className="badge rounded-pill bg-main cart-badge position-absolute top-0 start-100 translate-middle">{wishCount}</span>}
                            </Link>
                            <Link className="btn btn-icon position-relative" to="/cart" aria-label="Cart">
                                <i className="fas fa-shopping-cart"></i>
                                <span className="badge rounded-pill bg-main cart-badge position-absolute top-0 start-100 translate-middle">{numberOfCartItem}</span>
                            </Link>
                            <Link className="btn btn-icon" to="/userProfile" aria-label="Profile"><i className="fa-solid fa-user"></i></Link>
                            <button type="button" onClick={logout} className="btn btn-sm btn-outline-secondary px-3">Logout</button>
                        </>}
                    </div>
                </div>
            </div>
        </div>
    </nav>
}
