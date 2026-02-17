// Import Swiper React components
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, Pagination } from "swiper/modules";

// Import Swiper styles
import "swiper/css";
import "swiper/css/pagination";

const LoginSwiperSlider = () => {
  return (
    <Swiper
      spaceBetween={80}
      centeredSlides={false}
      autoplay={{
        delay: 2500,
        disableOnInteraction: false,
      }}
      pagination={{
        clickable: true,
      }}
      modules={[Autoplay, Pagination]}
      className="mySwiper"
    >
      <SwiperSlide>
        <div className="px-10 mb-10 lg:mt-10">
          <div className=" text-gray-50">
          "Prospct.io simplifies lead generation with its user-friendly interface. Whether you're on a free or paid plan, building accurate and affordable lists has never been easier. The data quality is impressive, helping us target our ideal clients effectively."
          </div>
          <div className="flex justify-center mt-3">
            <div className="rounded-full">
              <img
                loading="lazy"
                src="/images/buyer2.jpg"
                className="w-12 h-12 mr-4 rounded-full"
                alt="Company logo"
              />
            </div>
            <div className="text-start">
              <div className="text-sm font-semibold text-yellow-400">
                Mark Johnson
              </div>
              <div className="text-[13px] text-gray-50 font-extralight">
              Sales Manager
              </div>
            </div>
          </div>
        </div>
      </SwiperSlide>
      <SwiperSlide>
        <div className="px-10 mb-10 lg:mt-10">
          <div className=" text-gray-50">
          "With Prospct.io, I've streamlined my outreach efforts. The platform offers both free and premium options for gathering leads. I can quickly create lists with reliable data, making it a must-have tool for any marketing team looking to grow."
          </div>
          <div className="flex justify-center mt-3">
            <div className="rounded-full">
              <img
                width={50}
                height={50}
                loading="lazy"
                src="/images/buyer3.jpg"
                className="mr-4 rounded-full"
                alt="Company logo"
              />
            </div>
            <div className="text-start">
              <div className="text-sm font-semibold text-yellow-400">
              Sarah Thompson
              </div>
              <div className="text-[13px] text-gray-50 font-extralight">
              Marketing Specialist
              </div>
            </div>
          </div>
        </div>
      </SwiperSlide>
      <SwiperSlide>
        <div className="px-10 mb-10 lg:mt-10">
          <div className=" text-gray-50">
          "Prospct.io is a fantastic resource for lead generation. The platform allows for quick list building on both free and paid plans. The data is accurate and affordable, ensuring we connect with the right prospects every time."
          </div>
          <div className="flex justify-center mt-3">
            <div className="rounded-full">
              <img
                width={50}
                height={50}
                loading="lazy"
                src="/images/buyer1.jpg"
                className="mr-4 rounded-full"
                alt="Company logo"
              />
            </div>
            <div className="text-start">
              <div className="text-sm font-semibold text-yellow-400">
              David Smith
              </div>
              <div className="text-[13px] text-gray-50 font-extralight">
                Executive Officer
              </div>
            </div>
          </div>
        </div>
      </SwiperSlide>
    </Swiper>
  );
};

export default LoginSwiperSlider;
