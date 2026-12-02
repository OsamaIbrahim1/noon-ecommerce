import axios from 'axios'
import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Helmet } from 'react-helmet'
import { API_URL } from "../../config";

export default function Brand() {
    const [brands, setbrands] = useState([])
    const [isloading, setisloading] = useState(true)

    useEffect(() => {
        axios.get(`${API_URL}/brand/getBrands`, {
            headers: { accesstoken: 'accesstoken_' + localStorage.getItem('userToken') },
        })
            .then(({ data }) => setbrands(data.data || []))
            .catch(() => setbrands([]))
            .finally(() => setisloading(false))
    }, [])

    return <>
        <Helmet><title>Brands</title></Helmet>
        <h1 className="h3 fw-bolder mb-3">Brands</h1>
        {isloading ? <div className="text-center py-5"><i className="fas fa-spin fa-2x fa-spinner"></i></div> : brands.length === 0 ?
            <div className="empty-state"><i className="fa-solid fa-tags d-block"></i>No brands yet</div> :
            <div className="row g-4">
                {brands.map((brand) => <div key={brand._id} className="col-6 col-md-4 col-lg-3">
                    <div className="brand h-100 text-center">
                        <Link to={`/brandDetails/${brand._id}`} className="d-block">
                            <div className="ratio ratio-1x1">
                                <img src={brand.Image?.secure_url} alt={brand.name} style={{ objectFit: 'cover' }} loading="lazy" />
                            </div>
                        </Link>
                        <div className="p-3">
                            <h3 className="h6 fw-bold">{brand.name}</h3>
                            <Link className="btn bg-outline-main btn-sm w-100" to={`/productsBrand/${brand._id}`}>View products</Link>
                        </div>
                    </div>
                </div>)}
            </div>}
    </>
}
