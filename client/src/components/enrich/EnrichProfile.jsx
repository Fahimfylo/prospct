import { Link } from "react-router-dom";


export default function EnrichProfile() {
  return (
    <div className=" w-[67%] m-8 bg-white border-b border-gray-200 shadow">
      <div className="p-4">
        <div className="flex justify-between">
        <div className="flex">
          <div className="flex justify-center items-center">
            <div className="rounded-full w-10 h-10 bg-blue-600 flex font-semibold text-white items-center justify-center text-center">
              AB
            </div>
          </div>

          <div className="ml-2">
            <div className="text-lg font-semibold text-gray-700">
              Shirley Chen
            </div>
            <div className="text-gray-700 text-sm">shirley@narrativ.com</div>
          </div>
          </div>

          <button  className="w-24 h-10 bg-blue-600 text-white rounded-sm">Save</button>

        </div>
      </div>
      <div className="border-t p-4">
        <div className="text-sm font-semibold text-gray-700 mb-5">Lead details</div>
        <div className=" mb-5 flex">
        <div className="text-sm font-semibold text-gray-500">First name </div><div className="ml-8 text-gray-700">Shirley</div>
        </div>
        <div className=" mb-5 flex">
        <div className="text-sm font-semibold text-gray-500">Last name </div><div className="ml-8 text-gray-700">Chen</div>
        </div>
        <div className=" mb-5 flex">
        <div className="text-sm font-semibold text-gray-500">Email address </div><div className="ml-8 text-gray-700">shirley@narrativ.com</div>
        </div>
      </div>
      <div className="p-4">
        <div className="text-sm font-semibold text-gray-700 mb-5">Additional information</div>
        <div className=" mb-5 flex">
        <div className="text-sm font-semibold text-gray-500">LinkedIn URL </div><div className="ml-8 text-blue-600 truncate overflow-hidden">
    <Link href="https://www.linkedin.com/in/shrleychen/" target="_blank" rel="noopener noreferrer">
      https://www.linkedin.com/in/shrleychen/
    </Link>
  </div>
        </div>
        <div className=" mb-5 flex">
        <div className="text-sm font-semibold text-gray-500">Location </div><div className="ml-8 text-gray-700">Shirley</div>
        </div>

      </div>

      <div className="p-4 border-t">
        <div className="flex justify-between">
        <div className="flex">
          <div className="flex justify-center items-center">
            <div className="rounded-full w-10 h-10 bg-gray-700 flex font-semibold text-white items-center justify-center text-center">
              15
            </div>
          </div>

          <div className="ml-2">
            <div className="text-lg font-semibold text-gray-700">
            Founder & CEO at Narrativ
            </div>
            <div className="text-gray-700 text-sm">narrativ.com</div>
          </div>
          </div>

          <button  className="w-48 h-10 border border-gray-300 text-sm bg-white text-gray-600 rounded-sm">+42 employees Found</button>

        </div>
      </div>
      <div className="border-t p-4">
        <div className="text-sm font-semibold text-gray-700 mb-5">General Information</div>
        <div className=" mb-5 flex">
        <div className="text-sm font-semibold text-gray-500">Name </div><div className="ml-8 text-gray-700">Shirley</div>
        </div>
        <div className=" mb-5 flex">
        <div className="text-sm font-semibold text-gray-500">Employee count </div><div className="ml-8 text-gray-700">4</div>
        </div>
        <div className=" mb-5 flex">
        <div className="text-sm font-semibold text-gray-500">Description </div><div className="ml-8 text-gray-700 text-wrap">Narrativ is a subscription technology platform for brands to acquire new customers through trusted creators, not sponsored content or ads. By building the commerce and payments infrastructure for the 50 million+ creator economy, Narrativ introduces the first real alternative to the outdated e-commerce growth playbook.</div>
        </div>
      </div>
      <div className="p-4">
        <div className="text-sm font-semibold text-gray-700 mb-5">Company address</div>
        <div className=" mb-5 flex">
        <div className="text-sm font-semibold text-gray-500">Country </div><div className="ml-8">
        United States of America
  </div>
        </div>
        <div className=" mb-5 flex">
        <div className="text-sm font-semibold text-gray-500">Address </div><div className="ml-8 text-gray-700">Shirley</div>
        </div>

      </div>
    </div>
  );
}
