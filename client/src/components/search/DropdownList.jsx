import PropTypes from 'prop-types';

const DropdownList = ({ items, selectedList, onSelect, searchQuery }) => {
  const filteredItems = items.filter(
    (item) => !selectedList.includes(item.name)
  );

  return (
    <div className="w-full mt-1 border rounded-md bg-gray-50">
      {searchQuery.length === 0 ? (
        filteredItems.length > 0 ? (
          <ul>
            {filteredItems.map((item) => (
              <li
                key={item._id}
                onClick={() => onSelect(item.name)}
                className="px-2 py-1 border-b cursor-pointer hover:bg-gray-200"
              >
                {item.name}
              </li>
            ))}
          </ul>
        ) : (
          <div className="p-2 text-gray-500">No lists available.</div>
        )
      ) : (
        <div
          onClick={() => onSelect(searchQuery)}
          className="px-2 py-1 text-gray-500 cursor-pointer hover:bg-gray-100"
        >
          {`Create new list "${searchQuery}"`}
        </div>
      )}
    </div>
  );
};

DropdownList.propTypes = {
  items: PropTypes.arrayOf(PropTypes.shape({
    _id: PropTypes.string.isRequired,
    name: PropTypes.string.isRequired,
  })).isRequired,
  selectedList: PropTypes.arrayOf(PropTypes.string).isRequired,
  onSelect: PropTypes.func.isRequired,
  searchQuery: PropTypes.string.isRequired,
};

export default DropdownList;
