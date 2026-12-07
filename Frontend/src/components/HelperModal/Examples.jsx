import React from "react";
import DateTimePicker from "../Pages/VehiclePages/DateTimePicker";

const Examples = () => {
  return (
    <div>
      <DateTimePicker />
      <div className="bg-[#f9f9f9] text-lg font-semibold my-10 grid place-items-center">
        <div className=" w-44 h-36 grid floatEffect  place-items-center">
          Hover Me!
        </div>
      </div>
    </div>
  );
};

export default Examples;
