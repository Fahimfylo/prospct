import ListsPagination from "./ListsPagination";
import EditColumns from "../contact/EditColumns";
import CreateNewProperty from "../contact/CreateNewProperty";
import ExportContacts from "../contact/ExportContacts";
import CreateNewContact from "../contact/CreateNewContact";
import useStore from "../../store/store";

function ListsContainer({ data }) {
  const { user } = useStore();
  function formatDate(date) {
    const dateToFormat = new Date(date);
    const options = { month: "short", day: "numeric" };
    return new Intl.DateTimeFormat("en-US", options).format(dateToFormat);
  }

  return (
    <div className="mx-4 w-full py-4 h-[100%] overflow-y-hidden">
      <div className="overflow-x-scroll">
        <table className="w-full bg-white border border-gray-300">
          <thead className="">
            <tr>
              <th className="w-8 px-4 py-3 border">
                <input type="checkbox" className="" />
              </th>
              <th className="border w-[230px] py-3 px-4 text-start">Name</th>
              <th className="border w-[70px] py-3 px-4 text-start">Size</th>
              <th className="border w-[150px] py-3 px-4 text-start">
                Last updated
              </th>
              <th className="border w-[50px] py-3 px-4 text-start">Folder</th>
              <th className="border w-[150px] py-3 px-4 text-start">Owner</th>
              <th className="border w-[150px] py-3 px-4 text-start">
                Created at
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((list) => (
              <tr key={list._id}>
                <td className="text-center border">
                  <input type="checkbox" />
                </td>
                <td className="px-4 py-3 border">{list.name}</td>
                <td className="px-4 py-3 text-center border">3</td>
                <td className="px-4 py-3 border">
                  {formatDate(list.updatedAt)}
                </td>
                <td className="px-4 py-3 border">-</td>
                <td className="px-4 py-3 border">{user.username}</td>
                <td className="px-4 py-3 border">
                  {formatDate(list.createdAt)}
                </td>
              </tr>
            ))}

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

export default ListsContainer;
