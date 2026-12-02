import React, { useContext, useEffect, useState } from 'react'
import { productContext } from '../../Context/ProductContext'
import { useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import ProductCard from '../ProductCard/ProductCard'

export default function ProductCategory() {
    const [products, setproducts] = useState([])
    const [isloading, setisloading] = useState(false)
    let { getProductsForCategory } = useContext(productContext)
    let params = useParams()
    let navigate = useNavigate()

    async function productsCategory(categoryId) {
        setisloading(true)
        const response = await getProductsForCategory(categoryId).catch(() => null)
        setisloading(false)
        if (response?.data?.success) {
            if (response.data.data.length > 0) {
                setproducts(response.data.data)
            } else {
                toast.error('No products for this category', {
                    duration: 2000,
                    style: {
                        fontSize: 15,
                    },
                    className: 'toast-success',
                })
                navigate('/categories')
            }
        } else {
            toast.error('No products for this category')
            navigate('/categories')
        }
    }


    useEffect(() => {
        productsCategory(params.categoryId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    return <>

        <div className="row g-4">
            {isloading ? <div className='text-center py-5'><i className='fas fa-spin fa-2x fa-spinner'></i></div> : products?.map((product) => <div key={product._id} className="col-6 col-md-4 col-lg-3">
                <ProductCard product={product} />
            </div>)}
        </div>

    </>
}
