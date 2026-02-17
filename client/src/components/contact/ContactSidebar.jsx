function ContactSidebar() {
  return (
    <div className="w-[270px] ml-3 hidden sm:block bg-white mt-4 h-[80vh]">
      <div className="overflow-y-scroll h-full">
        <div className="font-semibold hover:bg-sky-100 hover:text-blue-500 transition-colors duration-300 py-3 px-4 rounded-sm cursor-pointer">
          My contacts
        </div>
        <div className="font-semibold hover:bg-sky-100 hover:text-blue-500 transition-colors duration-300 py-3 px-4 rounded-sm cursor-pointer">
          All emails
        </div>
        <div className="font-semibold hover:bg-sky-100 hover:text-blue-500 transition-colors duration-300 py-3 px-4 rounded-sm cursor-pointer">
          Valid emails
        </div>
        <div className="font-semibold hover:bg-sky-100 hover:text-blue-500 transition-colors duration-300 py-3 px-4 rounded-sm cursor-pointer">
          Accept all emails
        </div>
        <div className="font-semibold hover:bg-sky-100 hover:text-blue-500 transition-colors duration-300 py-3 px-4 rounded-sm cursor-pointer">
          No emails
        </div>
        <div className="font-semibold hover:bg-sky-100 hover:text-blue-500 transition-colors duration-300 py-3 px-4 rounded-sm cursor-pointer">
          No list
        </div>
        <div className="font-semibold hover:bg-sky-100 hover:text-blue-500 transition-colors duration-300 py-3 px-4 rounded-sm cursor-pointer">
          All saved views
        </div>
        <div className="mt-4">
          <div className="font-semibold hover:bg-sky-100 hover:text-sky-400 transition-colors duration-300 py-2 px-3 rounded-sm cursor-pointer">
            Filter
          </div>
          <div className="font-semibold hover:bg-sky-100 hover:text-sky-400 transition-colors duration-300 py-2 px-3 rounded-sm cursor-pointer">
            Add filter
          </div>
        </div>
        <div className="mt-4">
          <div className="font-semibold hover:bg-sky-100 hover:text-sky-400 transition-colors duration-300 py-2 px-3 rounded-sm cursor-pointer">
            Recent Lists
          </div>
          <div className="font-semibold hover:bg-sky-100 hover:text-sky-400 transition-colors duration-300 py-2 px-3 rounded-sm cursor-pointer">
            Abc
          </div>
        </div>
      </div>
    </div>
  );
}

export default ContactSidebar;
