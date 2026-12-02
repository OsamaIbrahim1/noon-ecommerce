import React, { useContext, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { productContext } from '../../Context/ProductContext'
import toast from 'react-hot-toast'
import { Helmet } from 'react-helmet'
import ProductCard from '../ProductCard/ProductCard'
export default function ProductsBrand() {

    const [products, setproducts] = useState([])
    const [isloading, setisloading] = useState(false)
    let { productsForSpecificBrand } = useContext(productContext)
    let params = useParams()
    let navigate = useNavigate()

    async function productsBrand(brandId) {
        setisloading(true)
        const response = await productsForSpecificBrand(brandId).catch(() => null)
        setisloading(false)
        if (response?.data?.success) {
            setproducts(response.data.data)
            toast.success('product for this Brand', {
                duration: 2000,
                style: {
                    fontSize: 15,
                },
                className: 'toast-success',
            })
        } else {
            toast.error('No products for this brand', {
                duration: 2000,
                style: {
                    fontSize: 15,
                },
                className: 'toast-success',
            })
            navigate('/brands')
        }
    }



    useEffect(() => {
        productsBrand(params.brandId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    return <>
        <Helmet>
            <title>Products Brand</title>
        </Helmet>
        <div className="row g-4">
            {isloading ? <div className='text-center py-5'><i className='fas fa-spin fa-2x fa-spinner'></i></div> : products?.map((product) => <div key={product._id} className="col-6 col-md-4 col-lg-3">
                <ProductCard product={product} />
            </div>)}
        </div>
    </>
}
