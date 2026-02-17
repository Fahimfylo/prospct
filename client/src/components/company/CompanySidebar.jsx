function CompanySidebar() {
    return (
      <div className="w-[270px] ml-3 hidden sm:block bg-white mt-4 h-[80vh]">
        <div className="overflow-y-scroll h-full">
          <div className="font-semibold hover:bg-sky-100 hover:text-blue-500 transition-colors duration-300 py-3 px-4 rounded-sm cursor-pointer">
            All companies
          </div>
          <div className="font-semibold hover:bg-sky-100 hover:text-blue-500 transition-colors duration-300 py-3 px-4 rounded-sm cursor-pointer">
            My companies
          </div>
          <div className="font-semibold hover:bg-sky-100 hover:text-blue-500 transition-colors duration-300 py-3 px-4 rounded-sm cursor-pointer">
            All saved views
          </div>
          
          <div className="mt-4">
            <div className="font-semibold hover:bg-sky-100 hover:text-blue-500 transition-colors duration-300 py-3 px-4 rounded-sm cursor-pointer">
              Filter
            </div>
            <div className="font-semibold hover:bg-sky-100 hover:text-blue-500 transition-colors duration-300 py-3 px-4 rounded-sm cursor-pointer">
              Add Filter
            </div>
          </div>
          
        </div>
      </div>
    );
  }
  
  export default CompanySidebar;
  