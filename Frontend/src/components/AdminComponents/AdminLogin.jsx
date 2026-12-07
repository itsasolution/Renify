import axios from "axios";
import React, { useContext, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { UserContext } from "../../context/context";
import toast from "react-hot-toast";
import { FaRegEye } from "react-icons/fa";
import { IoMdEyeOff } from "react-icons/io";
import CircularProgress from "@mui/material/CircularProgress";

export const AdminLogin = () => {
  const { user, setUser, url } = useContext(UserContext);
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm();

  useEffect(() => {
    if (user?.role === "admin") {
      navigate("/admin/dashboard", { replace: true });
    }
  }, [user, navigate]);

  const submit = async (data) => {
    const userInfo = {
      credential: data.credential,
      password: data.password,
    };

    try {
      const res = await axios.post(`${url}/admin/login`, userInfo);

      if (res.data?.userdata) {
        toast.success("Admin login successful!");
        setUser({ ...res.data.userdata });
        localStorage.setItem("userdata", JSON.stringify(res.data.userdata));
        navigate("/admin/dashboard", { replace: true });
      }
    } catch (err) {
      const msg = err.response?.data?.message || "Invalid username or password";
      toast.error(msg);
    }
  };

  return (
    <section className="h-screen opacityanime">
      <div className="h-full">
        <div className="flex md:h-full flex-wrap items-center justify-center gap-x-[40px]">
          <div className="shrink-1 basis-auto w-[70%] md:w-5/12">
            <img src="/login2.png" className="h-full md:w-[90%]" alt="Admin Login" />
          </div>
          <div className="mb-12 md:mb-0 w-full m-5 md:w-[30%] max-w-[410px] h-[25em] bg-white/80 md:p-10 p-6 rounded-lg shadow-md dark:bg-gray-900 border dark:border-gray-800">
            <form onSubmit={handleSubmit(submit)}>
              <div className="my-5 flex items-center before:mt-0.5 before:flex-1 before:border-t before:border-neutral-300 after:mt-0.5 after:flex-1 after:border-t after:border-neutral-300 dark:before:border-neutral-500 dark:after:border-neutral-500">
                <p className="mx-3 text-center text-lg text-cyan-400 font-semibold">
                  Admin Login
                </p>
              </div>

              <div className="relative z-0 w-full mb-5 group mt-8">
                <input
                  {...register("credential", { required: true })}
                  type="text"
                  className="block py-1.5 px-0 w-full text-gray-900 bg-transparent border-0 border-b-2 border-gray-300 appearance-none dark:text-white dark:border-gray-600 dark:focus:border-blue-500 focus:outline-none focus:ring-0 focus:border-blue-600 peer"
                  placeholder=""
                />
                <label className="peer-focus:font-medium text-sm absolute text-gray-500 dark:text-gray-300 duration-300 transform -translate-y-6 scale-75 top-3 -z-10 origin-[0] peer-focus:start-0 peer-focus:text-blue-600 peer-focus:dark:text-blue-500 peer-placeholder-shown:scale-100 peer-placeholder-shown:translate-y-0 peer-focus:scale-75 peer-focus:-translate-y-6">
                  Username or Email
                </label>
                {errors.credential && (
                  <p className="text-sm text-red-500">
                    Username or Email is required
                  </p>
                )}
              </div>

              <div className="relative z-0 w-full mb-5 group">
                <input
                  {...register("password", { required: true })}
                  type={showPassword ? "text" : "password"}
                  placeholder=""
                  className="block py-1.5 px-0 w-full text-gray-900 bg-transparent border-0 border-b-2 border-gray-300 appearance-none dark:text-white dark:border-gray-600 dark:focus:border-blue-500 focus:outline-none focus:ring-0 focus:border-blue-600 peer"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2 top-0"
                >
                  {showPassword ? (
                    <FaRegEye className="h-10 w-6" />
                  ) : (
                    <IoMdEyeOff className="h-10 w-6" />
                  )}
                </button>
                <label className="peer-focus:font-medium absolute text-sm text-gray-500 dark:text-gray-400 duration-300 transform -translate-y-6 scale-75 top-3 -z-10 origin-[0] peer-focus:start-0 peer-focus:text-blue-600 peer-focus:dark:text-blue-500 peer-placeholder-shown:scale-100 peer-placeholder-shown:translate-y-0 peer-focus:scale-75 peer-focus:-translate-y-6">
                  Password
                </label>
                {errors.password && (
                  <p className="text-sm text-red-500">Password is required</p>
                )}
              </div>

              <div className="text-center lg:text-left">
                <button
                  disabled={isSubmitting}
                  className={`inline-block mt-5 w-full rounded px-7 py-2 font-medium uppercase leading-normal text-white shadow-primary-3 transition duration-300 ease-in-out hover:shadow focus:outline-none bg-slate-900 hover:bg-slate-800 dark:bg-cyan-400 dark:text-black dark:hover:bg-cyan-300 ${
                    isSubmitting ? "cursor-not-allowed" : ""
                  }`}
                >
                  {isSubmitting ? (
                    <CircularProgress color="inherit" thickness={5} size={25} />
                  ) : (
                    "Login"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
};

export default AdminLogin;
