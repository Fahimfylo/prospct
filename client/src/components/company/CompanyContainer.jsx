import { Mail } from "lucide-react";
import ListsPagination from "./CompanyPagination";
import EditColumns from "../contact/EditColumns";
import CreateNewProperty from "../contact/CreateNewProperty";
import ExportContacts from "../contact/ExportContacts";
import CreateNewContact from "../contact/CreateNewContact";
function CompanyContainer() {
  return (
    <div className="mx-4 w-full py-4 h-[100%] overflow-y-hidden">
      <div className="overflow-x-scroll">
        <table className="border border-gray-300 bg-white w-[1700px]">
          <thead className="">
            <tr>
              <th className="border w-16 py-3 px-4 text-center">
                <input type="checkbox" className="" />
              </th>
              <th className="border w-[300px] py-3 px-4 text-start">Name</th>
              <th className="border w-[300px] py-3 px-4 text-start">Domain</th>
              <th className="border w-[300px] py-3 px-4 text-start">Industry</th>
              <th className="border w-[200px] py-3 px-4 text-start">Employees</th>
              <th className="border w-[300px] py-3 px-4 text-start">Headquarters</th>
              <th className="border w-[300px] py-3 px-4 text-start">Created at</th>
              <th className="border w-[300px] py-3 px-4 text-start">Source</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border text-center">
                <input type="checkbox" />
              </td>
              <td className="border py-2 px-4">
                <div className="flex items-center">
                  <div className="w-7 h-7 bg-blue-500 text-white rounded-md flex items-center justify-center mr-2">
                    C
                  </div>
                  <span>Constant</span>
                </div>
              </td>
              <td className="border py-2 px-4">
                <div className="flex items-center">
                  <span>constant.com</span>
                </div>
              </td>
              <td className="border py-2 px-4">Marketing</td>
              <td className="border py-2 px-4">
                200
              </td>
              <td className="border py-2 px-4">319 Clematis St Florida</td>
              <td className="border py-2 px-4">Jul 02</td>
              <td className="border py-2 px-4">Database search</td>
            </tr>

            <tr>
              <td className="border text-center">
                <input type="checkbox" />
              </td>
              <td className="border py-2 px-4">
                <div className="flex items-center">
                  <div className="w-7 h-7 bg-gray-600 text-white rounded-md flex items-center justify-center mr-2">
                    V
                  </div>
                  <span>Vultr</span>
                </div>
              </td>
              <td className="border py-2 px-4">
                <div className="flex items-center">
                  <span>vultr.com</span>
                </div>
              </td>
              <td className="border py-2 px-4">Internet</td>
              <td className="border py-2 px-4">
                150
              </td>
              <td className="border py-2 px-4">319 Clematis St Florida</td>
              <td className="border py-2 px-4">Jul 01</td>
              <td className="border py-2 px-4">Database search</td>
            </tr>

            {/* Add more rows as needed */}
          </tbody>
        </table>
      </div>
      <ListsPagination />
      <EditColumns />
      <CreateNewProperty />
      <ExportContacts />
      <CreateNewContact />
    </div>
  );
}

export default CompanyContainer;
