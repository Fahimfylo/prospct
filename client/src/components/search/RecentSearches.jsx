import { Bookmark, EllipsisVertical } from "lucide-react";
import { IoMdRefresh } from "react-icons/io";

const RecentSearches = () => {
  return (
    <div className="w-full md:w-[90%] lg:w-[50%] xl:w-[50%] h-full bg-white border rounded-md flex flex-col mb-4">
      <div className=" px-4 py-4 border-b">
        <div className="flex items-center">
          <span className="bg-blue-50 rounded-full p-1 mr-2">
            <IoMdRefresh size="20" className="text-blue-500" />
          </span>
          <span className=" font-medium text-gray-600">Recent searches</span>
        </div>
      </div>
      <ul className="space-y-2 px-4">
        <li className="flex items-center group justify-between border-b border-gray-200 py-2 px-1 cursor-pointer hover:bg-gray-100">
          <div>
            <div className="font-medium text-gray-600 text-sm group-hover:text-blue-400">
              With Emails, CEO, Owner
            </div>
            <div className="text-xs text-gray-600">June 12</div>
          </div>
          <div className="flex items-center text-gray-400">
            <Bookmark
              size={18}
              className="fa-solid fa-bookmark mr-2 hover:text-blue-600"
            />
            <EllipsisVertical
              size={18}
              className="fa-solid fa-bookmark mr-2 hover:text-blue-600"
            />
          </div>
        </li>
        <li className="flex items-center group justify-between border-b border-gray-200 py-2 px-1 cursor-pointer hover:bg-gray-100">
          <div>
            <div className="font-medium text-gray-600 text-sm group-hover:text-blue-400">
              With Emails, CEO, Owner
            </div>
            <div className="text-xs text-gray-600">June 12</div>
          </div>
          <div className="flex items-center text-gray-400">
            <Bookmark
              size={18}
              className="fa-solid fa-bookmark mr-2 hover:text-blue-600"
            />
            <EllipsisVertical
              size={18}
              className="fa-solid fa-bookmark mr-2 hover:text-blue-600"
            />
          </div>
        </li>
        <div className="text-sm text-blue-500 font-semibold cursor-pointer hover:underline">
          Show more
        </div>
      </ul>
    </div>
  );
};

export default RecentSearches;
