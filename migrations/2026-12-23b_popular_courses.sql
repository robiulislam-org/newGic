-- কোর্স পাতার "জনপ্রিয়" সারি (২৩ ডিসেম্বর ২০২৬)
-- গত ৯০ দিনে কতজন আলাদা শিক্ষার্থী কোনো কোর্সের পার্ট শেষ করেছেন বা কুইজ দিয়েছেন, তা দিয়ে সাজানো।
-- শুধু কোর্সের নম্বরগুলো ফেরত আসে; কতজন পড়ছে বা কারা পড়ছে তা কখনো দেখানো হয় না।
CREATE OR REPLACE FUNCTION public.gic_popular_courses(p_limit integer DEFAULT 8)
RETURNS integer[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH learners AS (
    SELECT e.course_id, lower(e.email) AS who
      FROM public.gic_point_events e
     WHERE e.created_at > now() - interval '90 days' AND e.course_id IS NOT NULL
    UNION
    SELECT split_part(c, '-', 1)::int, 's' || s.id::text
      FROM public.students s,
           jsonb_array_elements_text(CASE WHEN jsonb_typeof(to_jsonb(s.completed_chapters)) = 'array' THEN to_jsonb(s.completed_chapters) ELSE '[]'::jsonb END) c
     WHERE coalesce(s.updated_at, s.created_at) > now() - interval '90 days'
       AND c ~ '^\d+-\d+$'
  )
  SELECT coalesce(array_agg(course_id ORDER BY n DESC, course_id), '{}')
    FROM (SELECT course_id, count(DISTINCT who) n FROM learners GROUP BY course_id
          HAVING count(DISTINCT who) >= 2 ORDER BY n DESC, course_id
          LIMIT greatest(1, least(coalesce(p_limit, 8), 20))) x;
$$;
REVOKE ALL ON FUNCTION public.gic_popular_courses(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.gic_popular_courses(integer) TO anon, authenticated;
