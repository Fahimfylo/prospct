import { ChevronDown } from 'lucide-react';
import React, { useRef, useEffect, useState } from 'react';

const RelevanceDown = React.forwardRef((props, ref) => {
    const [isRelToggled, setIsRelToggled] = useState(false);
    const [isADToggled, setIsADToggled] = useState(false);
    const [selectedRel, setSelectedRel] = useState('Relevance'); // State for selected rel option
    const [selectedAD, setSelectedAD] = useState('Descending'); // State for selected ad option

    const divRRef = useRef(null);
    const toggleRRef = useRef(null);
    const divADRef = useRef(null);
    const toggleADRef = useRef(null);

    const handleRelToggle = (event) => {
        event.stopPropagation();
        setIsRelToggled(!isRelToggled); // Toggle the state
    };

    const handleADToggle = (event) => {
        event.stopPropagation();
        setIsADToggled(!isADToggled); // Toggle the state
    };

    const handleRelSelect = (option) => {
        setSelectedRel(option); // Update the selected rel option
        setIsRelToggled(false); // Close the dropdown
    };

    const handleADSelect = (option) => {
        setSelectedAD(option); // Update the selected ad option
        setIsADToggled(false); // Close the dropdown
    };

    useEffect(() => {
        const handleRelOutsideClick = (event) => {
            if (divRRef.current && !divRRef.current.contains(event.target) && !toggleRRef.current.contains(event.target)) {
                setIsRelToggled(false);
            }
        };

        document.addEventListener('mousedown', handleRelOutsideClick);

        return () => {
            document.removeEventListener('mousedown', handleRelOutsideClick);
        };
    }, [divRRef]);

    useEffect(() => {
        const handleADOutsideClick = (event) => {
            if (divADRef.current && !divADRef.current.contains(event.target) && !toggleADRef.current.contains(event.target)) {
                setIsADToggled(false);
            }
        };

        document.addEventListener('mousedown', handleADOutsideClick);

        return () => {
            document.removeEventListener('mousedown', handleADOutsideClick);
        };
    }, [divADRef]);

    return (
        <div ref={ref} className='layout-down border bg-white w-[180px] shadow-md p-4 text-[14px] text-gray-800'>
            <div className='mb-1'>Sort by...</div>
            
            {/* Relevance Section */}
            <div 
                onClick={handleRelToggle} 
                ref={toggleRRef}
                className='rel border relative border-gray-300 cursor-pointer hover:border-blue-500 flex justify-between items-center font-semibold px-2 py-[2px] rounded-sm mb-2'
            >
                <span className='rel-selected'>{selectedRel}</span>
                <ChevronDown size={16} />
            </div>
            
            {isRelToggled && (
                <div ref={divRRef} className='rel-options absolute shadow-sm z-20 border rounded-sm bg-white w-[147px] text-center h-28 overflow-y-scroll'>
                    {['Relevance', 'Company', 'Name', 'Country', 'Email'].map((option) => (
                        <div 
                            key={option} 
                            onClick={() => handleRelSelect(option)}
                            className={`rel-option py-1 font-semibold cursor-pointer ${selectedRel === option ? 'bg-blue-500 text-white' : ''}`}
                        >
                            {option}
                        </div>
                    ))}
                </div>
            )}
            
            {/* Ascending/Descending Section */}
            <div 
                className='ad border relative border-gray-300 cursor-pointer hover:border-blue-500 flex justify-between items-center font-semibold px-2 py-[2px] rounded-sm mb-2'
                onClick={handleADToggle}
                ref={toggleADRef}
            >
                <span className='ad-selected'>{selectedAD}</span>
                <ChevronDown size={16} />
            </div>
            
            {isADToggled && (
                <div ref={divADRef} className='ad-options absolute shadow-sm z-20 border rounded-sm bg-white w-[147px] text-center'>
                    {['Ascending', 'Descending'].map((option) => (
                        <div 
                            key={option} 
                            onClick={() => handleADSelect(option)}
                            className={`ad-option py-1 font-semibold cursor-pointer ${selectedAD === option ? 'bg-blue-500 text-white' : ''}`}
                        >
                            {option}
                        </div>
                    ))}
                </div>
            )}
            
            <button className='bg-blue-500 hover:bg-blue-600 text-white w-full text-center font-semibold px-2 py-[2px] rounded-sm'>
                Apply
            </button>
        </div>
    );
});

RelevanceDown.displayName = 'RelevanceDown';

export default RelevanceDown;
