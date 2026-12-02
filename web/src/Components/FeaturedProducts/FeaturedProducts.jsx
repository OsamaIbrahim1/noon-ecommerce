import React, { useEffect, useState } from 'react'
import axios from 'axios'
import { API_URL } from "../../config";
import ProductCard from '../ProductCard/ProductCard'

export default function FeaturedProducts() {
    const [products, setProducts] = useState([])
    const [isloading, setisloading] = useState(true)

    useEffect(() => {
        axios.get(`${API_URL}/product/getProduct`, {
            headers: { accesstoken: 'accesstoken_' + localStorage.getItem('userToken') },
        })
            .then(({ data }) => setProducts(data.data || []))
            .catch(() => setProducts([]))
            .finally(() => setisloading(false))
    }, [])

    return <>
        <h2 className="section-title h4">Featured products</h2>
        {isloading ? <div className="text-center py-5"><i className="fas fa-spin fa-2x fa-spinner"></i></div> : products.length === 0 ?
            <div className="empty-state"><i className="fa-solid fa-box-open d-block"></i>No products yet</div> :
            <div className="row g-4">
                {products.map((product) => <div key={product._id} className="col-6 col-md-4 col-lg-3">
                    <ProductCard product={product} />
                </div>)}
            </div>}
    </>
}
