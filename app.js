(() => {
  const $ = (id) => document.getElementById(id);
  const status = (msg) => $("status").textContent = msg;
  const client = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
  let studentName = "", selectedExam = null, questions = [];

  $("loadExams").addEventListener("click", async () => {
    studentName = $("studentName").value.trim().replace(/\\s+/g, " ");
    if (studentName.split(" ").length < 3) return status("من فضلك اكتب الاسم الثلاثي.");
    status("جاري تحميل الامتحانات...");
    const { data, error } = await client.rpc("get_open_exams");
    if (error) return status("تعذر تحميل الامتحانات: " + error.message);
    if (!data || !data.length) return status("لا توجد امتحانات متاحة حاليًا.");
    const choice = prompt("اكتب رقم الامتحان:\n" + data.map((e,i) => `${i+1}- ${e.title || e.name || "امتحان"}`).join("\n"));
    const idx = Number(choice) - 1;
    if (!Number.isInteger(idx) || idx < 0 || idx >= data.length) return status("اختيار غير صحيح.");
    selectedExam = data[idx];
    const examId = selectedExam.id || selectedExam.exam_id;
    const { data: qs, error: qErr } = await client.rpc("get_exam_questions", { p_exam_id: examId });
    if (qErr) return status("تعذر تحميل الأسئلة: " + qErr.message);
    questions = qs || [];
    if (!questions.length) return status("هذا الامتحان لا يحتوي على أسئلة بعد.");
    $("examTitle").textContent = selectedExam.title || selectedExam.name || "الامتحان";
    $("examForm").innerHTML = questions.map((q,i) => {
      const opts = [q.option_a,q.option_b,q.option_c,q.option_d];
      return `<fieldset><legend>${i+1}. ${escapeHtml(q.question_text || q.question || "")}</legend>` +
        opts.map((o,j) => `<label class="option"><input type="radio" name="q_${q.id}" value="${j}"> ${escapeHtml(o || "")}</label>`).join("") +
        `</fieldset>`;
    }).join("");
    $("examPanel").classList.remove("hidden");
    status("أجب عن كل الأسئلة ثم اضغط تسليم الإجابات.");
  });

  $("submitExam").addEventListener("click", async () => {
    if (!selectedExam) return;
    const answers = {};
    for (const q of questions) {
      const chosen = document.querySelector(`input[name="q_${q.id}"]:checked`);
      if (!chosen) return status("من فضلك أجب عن جميع الأسئلة.");
      answers[q.id] = Number(chosen.value);
    }
    $("submitExam").disabled = true;
    status("جاري تسليم الإجابات...");
    const { data, error } = await client.rpc("submit_exam", {
      p_exam_id: selectedExam.id || selectedExam.exam_id,
      p_student_name: studentName,
      p_answers: answers
    });
    if (error) {
      $("submitExam").disabled = false;
      return status(error.message.includes("duplicate") ? "تم تسجيل محاولة لهذا الاسم من قبل." : "تعذر التسليم: " + error.message);
    }
    $("examPanel").classList.add("hidden");
    $("resultPanel").classList.remove("hidden");
    $("resultText").textContent = typeof data === "object" ? (data.message || "تم حفظ إجابتك بنجاح.") : "تم حفظ إجابتك بنجاح.";
  });

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  }
})();
