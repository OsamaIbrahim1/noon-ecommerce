import axios from 'axios'
import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Slider from 'react-slick'
import { API_URL } from "../../config";

export default function SliderCategory() {

    let [categories, setcategories] = useState([])
    const [isloading, setisloading] = useState(false)
    let navigate = useNavigate()

    async function getCategories() {
        try {
            setisloading(true)
            let { data } = await axios.get(`${API_URL}/category/categories`, {
                headers: {
                    'accesstoken': 'accesstoken_' + localStorage.getItem('userToken')
                }
            })
            setcategories(data.data)
            setisloading(false)
        } catch (error) {
            console.log(error)
            navigate('/register')
        }
    }

    useEffect(() => {
        getCategories()
    }, [])

    const settings = {
        dots: true,
        infinite: true,
        speed: 500,
        slidesToShow: 3,
        responsive: [{ breakpoint: 992, settings: { slidesToShow: 2 } }, { breakpoint: 576, settings: { slidesToShow: 1 } }],
        slidesToScroll: 1
    };

    return <>

        {isloading ? <div className='text-center'></div> : <>

            <h2 className='section-title h4'>Shop by category</h2>
            <Slider className='mb-4 category-slider' {...settings}>
                {categories?.map((category) => <div className='p-2' key={category._id}>
                    <Link to={`/productcategory/${category._id}`} className='category d-block'>
                        <div className='ratio ratio-16x9'>
                            <img src={category.Image?.secure_url} alt={category.name} style={{ objectFit: 'cover' }} />
                        </div>
                        <h3 className='h6 fw-bold text-center py-3 m-0'>{category.name}</h3>
                    </Link>
                </div>)}
            </Slider>
        </>
        }
    </>
}
