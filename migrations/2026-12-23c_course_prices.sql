-- কোর্সের নতুন দাম (২৩ ডিসেম্বর ২০২৬, রবিউল ইসলামের নির্দেশে)
-- প্রতিটি প্রিমিয়াম কোর্স ৳৪৯, সব কোর্সের বান্ডেল ৳৫০০। আগের দাম আর অফারের দাম একই, তাই কোনো কাটা দাম দেখায় না।
-- আগের অর্ডার, কেনা কোর্স আর কোড যেমন ছিল তেমনই থাকে (অর্ডারে দাম আলাদা করে রাখা আছে)।
UPDATE public.gic_course_catalog SET regular_price = 49, offer_price = 49 WHERE course_id <> 0;
UPDATE public.gic_course_catalog SET regular_price = 500, offer_price = 500 WHERE course_id = 0;
