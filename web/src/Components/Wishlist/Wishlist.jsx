import axios from 'axios'
import React, { useContext, useEffect, useState } from 'react'
import { Helmet } from 'react-helmet'
import { Link } from 'react-router-dom'
import { API_URL } from '../../config'
import { wishlistContext } from '../../Context/WishlistContext'
import ProductCard from '../ProductCard/ProductCard'

export default function Wishlist() {
    const { ids } = useContext(wishlistContext)
    const [products, setProducts] = useState([])
    const [isloading, setisloading] = useState(true)

    useEffect(() => {
        axios.get(`${API_URL}/wishlist`, { headers: { accesstoken: 'accesstoken_' + localStorage.getItem('userToken') } })
            .then(({ data }) => setProducts(data.data || []))
            .catch(() => setProducts([]))
            .finally(() => setisloading(false))
    }, [])

    // removing a heart takes the card off the page right away
    const visible = products.filter((p) => ids.has(p._id))

    return <>
        <Helmet><title>Wishlist</title></Helmet>
        <h1 className="h3 fw-bolder mb-4">My wishlist <span className="text-muted fs-6">{visible.length} items</span></h1>
        {isloading ? <div className="text-center py-5"><i className="fas fa-spin fa-2x fa-spinner"></i></div> : visible.length === 0 ?
            <div className="empty-state">
                <i className="fa-regular fa-heart d-block"></i>
                Nothing saved yet. Tap the heart on any product to keep it here.
                <div className="mt-3"><Link to="/products" className="btn bg-main px-4">Browse products</Link></div>
            </div> :
            <div className="row g-4">
                {visible.map((product) => <div key={product._id} className="col-6 col-md-4 col-lg-3">
                    <ProductCard product={product} />
                </div>)}
            </div>}
    </>
}
