import React, { useCallback, useContext, useEffect, useState } from "react";
import axios from "axios";
import { useParams } from "react-router";
import toast from "react-hot-toast";
import { Link } from "react-router-dom";
import { UserContext } from "../../../context/context";
import DateTimePicker from "./DateTimePicker";
import CardSlider from "../../Cards/CardSlider";
import ImageSection from "./ImageSection";
import ReviewForm from "./ReviewForm";
import ModelRed from "../../HelperModal/ModelRed";
import { CircularProgress } from "@mui/material";
import Reviews from "./Reveiws";
import VehicleDetailText from "./VehicleDetailText";
import BookingDetails from "../BookingPages/BookingDetails";
import { loadRazorpayScript } from "../../../utils/loadRazorpay";

export const VehicleDetails = () => {
  const { user, url } = useContext(UserContext);

  const [booking, setBooking] = useState({});
  const [image, setImage] = useState("");
  const [vehicle, setVehicle] = useState();
  const [schedule, setSchedule] = useState({
    bookings: [],
    isCurrentlyBooked: false,
    currentReturnDate: null,
  });
  const [loader, setLoader] = useState(false);
  const [paymentEnabled, setPaymentEnabled] = useState(false);

  const { id } = useParams();

  const fetchSchedule = useCallback(() => {
    axios
      .get(`${url}/vehicles/${id}/schedule`)
      .then((res) => {
        if (res?.data) {
          setSchedule(res.data);
        }
      })
      .catch((err) => {
        console.error("Failed to fetch vehicle schedule:", err);
      });
  }, [url, id]);

  useEffect(() => {
    axios
      .get(`${url}/vehicles/findvehicle/${id}`)
      .then((res) => {
        if (res) {
          setVehicle(res.data);
          setImage(res.data.images?.[0]);
        }
      })
      .catch((err) => {
        console.log(err);
        toast.error(err?.response?.data);
      });

    fetchSchedule();

    axios
      .get(`${url}/payment/config`)
      .then((res) => {
        setPaymentEnabled(Boolean(res?.data?.enabled));
      })
      .catch(() => {
        setPaymentEnabled(false);
      });

    // Only fetch active booking when a customer is signed in
    if (user?._id && user?.role === "user") {
      axios
        .post(`${url}/user/checkBooking`, { uid: user._id, vid: id })
        .then((res) => {
          setBooking(res.data.booking);
        })
        .catch((err) => {
          console.error(err);
        });
    }
  }, [id, url, user?._id, user?.role, fetchSchedule]);

  const [dateAndCost, setDateAndCost] = useState(undefined);

  // getdates
  const getDate = (dateAndCost) => {
    setDateAndCost(dateAndCost);
  };

  // booking ride
  const Bookeride = async () => {
    if (!dateAndCost) {
      toast.error("Select Date First");
      return;
    }

    const baseBookingData = {
      id: id,
      userId: user._id,
      ...dateAndCost,
      passCode: Math.floor(1000 + Math.random() * 9000),
    };

    if (!paymentEnabled) {
      setLoader(true);
      axios
        .post(`${url}/user/bookVehicle`, baseBookingData)
        .then((res) => {
          if (res.data) {
            setBooking(res.data.booking);
            fetchSchedule();
            toast.success("Vehicle Booked");
          }
          setLoader(false);
        })
        .catch((err) => {
          console.error(err);
          toast.error(err.response?.data?.message || "Unable to book vehicle");
          setLoader(false);
        });
      return;
    }

    setLoader(true);
    try {
      const sdkLoaded = await loadRazorpayScript();
      if (!sdkLoaded || !window.Razorpay) {
        toast.error("Unable to load Razorpay checkout. Please try again.");
        setLoader(false);
        return;
      }

      const orderRes = await axios.post(`${url}/payment/create-order`, {
        id,
        startDate: dateAndCost.startDate,
        endDate: dateAndCost.endDate,
      });

      const { orderId, amount, currency, keyId } = orderRes.data;

      const options = {
        key: keyId,
        amount,
        currency,
        name: "Renify",
        description: `${vehicle?.brand || ""} ${vehicle?.model || "Vehicle Rental"}`.trim(),
        order_id: orderId,
        prefill: {
          name: user?.name || "",
          email: user?.email || "",
          contact: user?.mobileNumber ? String(user.mobileNumber) : "",
        },
        handler: async (paymentResponse) => {
          try {
            const verifyRes = await axios.post(`${url}/payment/verify-and-book`, {
              ...baseBookingData,
              razorpay_order_id: paymentResponse.razorpay_order_id,
              razorpay_payment_id: paymentResponse.razorpay_payment_id,
              razorpay_signature: paymentResponse.razorpay_signature,
            });
            if (verifyRes.data?.booking) {
              setBooking(verifyRes.data.booking);
              fetchSchedule();
              toast.success("Payment verified & Vehicle Booked!");
            }
          } catch (verifyErr) {
            console.error(verifyErr);
            toast.error(
              verifyErr.response?.data?.message ||
                "Payment verification failed. Contact support."
            );
          } finally {
            setLoader(false);
          }
        },
        modal: {
          ondismiss: () => {
            setLoader(false);
            toast.error("Payment cancelled");
          },
        },
      };

      const razorpay = new window.Razorpay(options);
      razorpay.on("payment.failed", (resp) => {
        setLoader(false);
        toast.error(resp?.error?.description || "Payment failed");
      });
      razorpay.open();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || "Unable to initiate payment");
      setLoader(false);
    }
  };

  // FIX: was axios.get — changed to axios.delete (backend route is now DELETE /cancelBooking)
  const cancel = () => {
    setLoader(true);
    axios
      .delete(`${url}/user/cancelBooking/${booking?._id}`)
      .then((res) => {
        if (res) {
          setBooking({});
          fetchSchedule();
          toast.success("Cancelled");
        }
        setLoader(false);
      })
      .catch((err) => {
        console.error(err);
        setLoader(false);
      });
    setDateAndCost(undefined);
  };

  return (
    <>
      <div className="grid  md:grid-cols-2 items-start grid-cols-1 gap-2 mt-3 px-1 md:px-4">
        {/* Image Section */}
        <ImageSection vehicle={vehicle} setImage={setImage} image={image} />

        <div className="md:p-4 p-2  dark:bg-slate-900 bg-white/75 shadow hover:shadow-md duration-200  rounded-xl ">
          <VehicleDetailText vehicle={vehicle} />

          {vehicle?.availability === false ? (
            <div className="my-3 rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-800 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300 text-center font-medium">
              This vehicle listing is currently paused by the owner.
            </div>
          ) : schedule.isCurrentlyBooked && schedule.currentReturnDate ? (
            <div className="my-3 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-700 px-4 py-2.5 text-sm text-amber-800 dark:text-amber-200 text-center">
              <strong>Currently Booked / Out on Ride</strong> — Expected back by{" "}
              <span className="font-semibold">
                {new Date(schedule.currentReturnDate).toLocaleString(undefined, {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: true,
                })}
              </span>
              . You can reserve an available slot after that below.
            </div>
          ) : null}

          {/* DateTime Scheduler */}
          {!booking?.startDate ? (
            <DateTimePicker
              getDate={getDate}
              vehicle={vehicle}
              bookedSlots={schedule.bookings}
            />
          ) : (
            <>
              {booking.status === "Ongoing" ? (
                <div className="p-2 rounded-lg md:mt-2 mt-8 text-center mx-auto text-xl">
                  <span className="bg-gray-100 p-4 pr-0 py-2.5 rounded-full dark:bg-gray-800/90">
                    status &nbsp;
                    <span className="m-1 px-4 py-2 bg-cyan-500 text-white font-semibol rounded-full shadow-md ">
                      Ongoing
                    </span>
                  </span>
                </div>
              ) : (
                <div className="p-4 bg-gray-100 dark:bg-gray-800/90 rounded-lg shadow-lg text-center max-w-[500px] mx-auto">
                  <span className="inline-block px-4 py-2 bg-cyan-500 text-white font-semibold rounded-full shadow-md text-xl mb-2">
                    Pass Code: {booking.passCode}
                  </span>
                  <p className="mt-2 text-gray-700 dark:text-gray-200 text-sm">
                    Share this passcode with the vehicle owner to start your
                    ride.
                  </p>
                </div>
              )}

              <BookingDetails booking={booking} />
            </>
          )}

          {/* Booking and Cancel Function */}
          <div className="flex flex-col items-center ">
            {user?._id ? (
              booking?.user ? (
                // ongoing can't cancel only by owner
                booking.status !== "Ongoing" && (
                  <ModelRed
                    btnName="Cancel Booking"
                    message="Are You Sure You Want to cancel Your Ride"
                    heading="Cancel Booking"
                    actionName="Cancel Ride"
                    fn={cancel}
                    bgclr="bg-rose-600"
                    cls="w-[40%] btn hover:bg-rose-500 hover:ring-2 ring-white border-none h-12 text-white text-base align-middle shadow-md rounded-full flex items-center justify-center p-3 bg-rose-600"
                  />
                )
              ) : (
                // IF AVAILABLE THEN ONLY BOOK
                <>
                  {vehicle?.availability === false ? (
                    <span className="text-lg ring-1 rounded-full p-2 px-3 dark:ring-white ring-black ">
                      Not Available
                    </span>
                  ) : (
                    <button
                      className="w-[50%] btn hover:bg-green-500 hover:ring-2 ring-white border-none h-12 text-white text-base align-middle shadow-md rounded-full flex items-center justify-center p-3 bg-green-500"
                      onClick={() => Bookeride()}
                    >
                      {loader ? (
                        <CircularProgress
                          color="inherit"
                          thickness={5}
                          size={25}
                        />
                      ) : paymentEnabled && dateAndCost?.cost ? (
                        `Pay ₹${dateAndCost.cost} & Book`
                      ) : (
                        "Book Ride"
                      )}
                    </button>
                  )}
                </>
              )
            ) : (
              <Link to={"/user-login"}>
                <button className="w-full btn hover:ring-2 border-none h-12 ring-white text-white text-base align-middle shadow-md rounded-full flex items-center justify-center p-3 px-5 bg-green-500">
                  Login to Book Ride
                </button>
              </Link>
            )}
          </div>
        </div>
      </div>

      <Reviews reviews={vehicle?.reviews} />
      <ReviewForm user={user} vid={id} />

      <div className="my-28">
        <CardSlider />
      </div>
    </>
  );
};
