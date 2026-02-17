import { Mail } from "lucide-react";
import ContactPagination from "./ContactPagination";
import EditColumns from "./EditColumns";
import CreateNewProperty from "./CreateNewProperty";
import ExportContacts from "./ExportContacts";
import CreateNewContact from "./CreateNewContact";
function ContactsContainer() {
  return (
    <div className="mx-4 w-full py-4 h-[100%] overflow-y-hidden">
      <div className="overflow-x-scroll">
        <table className="border border-gray-300 bg-white w-[1700px]">
          <thead className="">
            <tr>
              <th className="border w-16 py-3 px-5 tex-center">
                <input type="checkbox" className="" />
              </th>
              <th className="border w-[300px] py-3 px-4 text-start">Name</th>
              <th className="border w-[300px] py-3 px-4 text-start">Email</th>
              <th className="border w-[300px] py-3 px-4 text-start">Job Title</th>
              <th className="border w-[300px] py-3 px-4 text-start">Company</th>
              <th className="border w-[300px] py-3 px-4 text-start">Location</th>
              <th className="border w-[300px] py-3 px-4 text-start">Created at</th>
              <th className="border w-[300px] py-3 px-4 text-start">Source</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border w-16 text-center">
                <input type="checkbox" />
              </td>
              <td className="border w-80 py-2 px-4">
                <div className="flex items-center">
                  <div className="w-8 h-8 bg-green-200 text-green-800 rounded-full flex items-center justify-center mr-2">
                    BR
                  </div>
                  <span>Brian Regienczuk</span>
                </div>
              </td>
              <td className="border w-80 py-3 px-4">
                <div className="flex items-center">
                  <Mail size={16} className="mr-2 text-green-500" />
                  <span>brian@gmail.com</span>
                </div>
              </td>
              <td className="border w-80 py-2 px-4">CEO</td>
              <td className="border w-80 py-2 px-4">
                <div className="flex items-center">
                  <div className="w-8 h-8 bg-green-200 text-green-800 rounded-full flex items-center justify-center mr-2">
                    BR
                  </div>
                  <span>Brian Regienczuk</span>
                </div>
              </td>
              <td className="border w-80 py-2 px-4">Location</td>
              <td className="border w-80 py-2 px-4">Created at</td>
              <td className="border w-80 py-2 px-4">Source</td>
            </tr>

            <tr>
              <td className="border w-16 text-center">
                <input type="checkbox" />
              </td>
              <td className="border w-80 py-2 px-4">
                <div className="flex items-center">
                  <div className="w-8 h-8 bg-green-200 text-green-800 rounded-full flex items-center justify-center mr-2">
                    BR
                  </div>
                  <span>Brian Regienczuk</span>
                </div>
              </td>
              <td className="border w-80 py-2 px-4">
                <div className="flex items-center">
                  <Mail size={16} className="mr-2 text-green-500" />
                  <span>brian@gmail.com</span>
                </div>
              </td>
              <td className="border w-80 py-2 px-4">CEO</td>
              <td className="border w-80 py-2 px-4">
                <div className="flex items-center">
                  <div className="w-8 h-8 bg-green-200 text-green-800 rounded-full flex items-center justify-center mr-2">
                    BR
                  </div>
                  <span>Brian Regienczuk</span>
                </div>
              </td>
              <td className="border w-80 py-2 px-4">Location</td>
              <td className="border w-80 py-2 px-4">Created at</td>
              <td className="border w-80 py-2 px-4">Source</td>
            </tr>

            {/* Add more rows as needed */}
          </tbody>
        </table>
      </div>
      <ContactPagination />
      <EditColumns />
      <CreateNewProperty />
      <ExportContacts />
      <CreateNewContact />
    </div>
  );
}

export default ContactsContainer;
