import axios from 'axios'
import React, { useEffect, useState } from 'react'
import { Helmet } from 'react-helmet'
import { Link } from 'react-router-dom'
import { API_URL } from "../../config";

export default function Categories() {
    const [categories, setcategories] = useState([])
    const [isloading, setisloading] = useState(true)

    useEffect(() => {
        axios.get(`${API_URL}/category/categories`, {
            headers: { accesstoken: 'accesstoken_' + localStorage.getItem('userToken') },
        })
            .then(({ data }) => setcategories(data.data || []))
            .catch(() => setcategories([]))
            .finally(() => setisloading(false))
    }, [])

    return <>
        <Helmet><title>Categories</title></Helmet>
        <h1 className="h3 fw-bolder mb-3">Categories</h1>
        {isloading ? <div className="text-center py-5"><i className="fas fa-spin fa-2x fa-spinner"></i></div> : categories.length === 0 ?
            <div className="empty-state"><i className="fa-solid fa-layer-group d-block"></i>No categories yet</div> :
            <div className="row g-4">
                {categories.map((category) => <div key={category._id} className="col-12 col-md-6 col-lg-4">
                    <div className="category h-100">
                        <div className="ratio ratio-16x9">
                            <img src={category.Image?.secure_url} alt={category.name} style={{ objectFit: 'cover' }} loading="lazy" />
                        </div>
                        <div className="p-3">
                            <h3 className="h5 fw-bold mb-3">{category.name}</h3>
                            <div className="d-flex gap-2">
                                <Link className="btn bg-main btn-sm flex-fill" to={`/productcategory/${category._id}`}>Products</Link>
                                <Link className="btn bg-outline-main btn-sm flex-fill" to={`/brandcategory/${category._id}`}>Brands</Link>
                            </div>
                        </div>
                    </div>
                </div>)}
            </div>}
    </>
}
