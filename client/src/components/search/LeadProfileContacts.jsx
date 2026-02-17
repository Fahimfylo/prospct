import { MdEmail, MdOutlineDescription } from "react-icons/md";
import { FaPhoneAlt, FaList, FaBriefcase, FaCalendar } from "react-icons/fa";
import { Link } from "react-router-dom";

export default function LeadProfileContacts() {
    return(
        <div className="user-profile flex-1 overflow-y-auto pb-[80px]">
        <div className="flex justify-between items-center w-full">

          <div className="font-semibold text-sm cursor-pointer w-1/2 text-center py-2 border-b-2">All Contacts</div>
          <div className="font-semibold text-sm cursor-pointer w-1/2 text-center py-2 border-b-2">Saved Contacts</div>


      </div>

      <div className="mt-6 px-4">
        {/* Search Input */}
        <div className="flex items-center mb-1">
          <input
            type="text"
            placeholder="Search by name, position, location"
            className="w-full px-2 text-gray-800 border border-gray-300 rounded-sm outline-none"
          />
          <div className="ml-2 text-gray-400 cursor-pointer">
            
          </div>
        </div>

        {/* Contacts List */}
        <div className="">
          {/* Contact 1 */}
          <div className="flex flex-col py-3 border-b border-gray-200">
            <span className="font-semibold text-sm cursor-pointer pb-1">Jamie Sutherland</span>
            <span className=" text-sm pb-1">Co-Founder & CEO</span>
            <span className=" text-sm text-gray-400">United States</span>
          </div>

          {/* Contact 2 */}
          <div className="flex flex-col py-3 border-b border-gray-200">
            <span className="font-semibold text-sm cursor-pointer pb-1">Jamie Sutherland</span>
            <span className=" text-sm pb-1">Co-Founder & CEO</span>
            <span className=" text-sm text-gray-400">United States</span>
          </div>

          {/* Contact 3 */}
          <div className="flex flex-col py-3 border-b border-gray-200">
            <span className="font-semibold text-sm cursor-pointer pb-1">Jamie Sutherland</span>
            <span className=" text-sm pb-1">Co-Founder & CEO</span>
            <span className=" text-sm text-gray-400">United States</span>
          </div>


          {/* Contact 5 */}
          <div className="flex flex-col py-3 border-b border-gray-200">
            <span className="font-semibold text-sm cursor-pointer pb-1">Jamie Sutherland</span>
            <span className=" text-sm pb-1">Co-Founder & CEO</span>
            <span className=" text-sm text-gray-400">United States</span>
          </div>

          {/* Contact 6 */}
          <div className="flex flex-col py-3 border-b border-gray-200">
            <span className="font-semibold text-sm cursor-pointer pb-1">Jamie Sutherland</span>
            <span className=" text-sm pb-1">Co-Founder & CEO</span>
            <span className=" text-sm text-gray-400">United States</span>
          </div>

        </div>
      </div>
      </div>
    )
}