import React, { useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronRight, ChevronLeft, Target, Activity, User, Ruler, Scale, Camera } from "lucide-react";
import { db } from "@/components/supabaseApi";
import { useMutation } from "@tanstack/react-query";
import ProfileAvatarPicker from "@/components/profile/ProfileAvatarPicker";

const TOTAL_STEPS = 6;

export default function OnboardingModal({ user, profile, isOpen, onComplete }) {
  const [step, setStep] = useState(1);
  const [skipped, setSkipped] = useState(false);
  const [formData, setFormData] = useState({
    height: profile?.height || "",
    current_weight: profile?.current_weight || "",
    target_weight: profile?.target_weight || "",
    age: profile?.age || "",
    gender: profile?.gender || "male",
    goal: profile?.goal || "weight_loss",
    fitness_level: profile?.fitness_level || "Iniciante",
    activity_level: profile?.activity_level || "moderate",
    body_type: profile?.body_type || "mesomorph",
    // A saved photo without recorded consent would disable the last step.
    avatar_url: profile?.avatar_public_consent_at ? profile.avatar_url : null,
    avatar_public_consent_at: profile?.avatar_public_consent_at || null,
  });

  const createProfileMutation = useMutation({
    mutationFn: async (data) => {
      const height = Number(data.height);
      const currentWeight = Number(data.current_weight);
      const age = Number(data.age);

      const bmr = data.gender === "male"
        ? 10 * currentWeight + 6.25 * height - 5 * age + 5
        : 10 * currentWeight + 6.25 * height - 5 * age - 161;

      const activityMultipliers = {
        sedentary: 1.2,
        light: 1.375,
        moderate: 1.55,
        active: 1.725,
        very_active: 1.9,
      };

      let tdee = bmr * (activityMultipliers[data.activity_level] || 1.55);
      let calories = tdee;
      if (data.goal === "weight_loss") calories = tdee - 500;
      if (data.goal === "muscle_gain") calories = tdee + 300;

      const protein = currentWeight * 2;
      const fats = (calories * 0.25) / 9;
      const carbs = (calories - (protein * 4) - (fats * 9)) / 4;

      // Signup already created the row, so this completes it.
      return db.UserProfile.upsert({
        id: user.id,
        user_id: user.id,
        email: user.email,
        display_name: (profile?.display_name || user.full_name || user.email?.split("@")[0] || "Atleta").slice(0, 20),
        height,
        age,
        weight: currentWeight,
        goal_weight: Number(data.target_weight),
        gender: data.gender,
        objective: data.goal,
        biotype: data.body_type,
        activity_level: data.activity_level,
        fitness_level: data.fitness_level,
        daily_calorie_target: Math.round(calories),
        protein_target: Math.round(protein),
        carbs_target: Math.round(carbs),
        fats_target: Math.round(fats),
        theme_preference: profile?.theme_preference || "default",
        avatar_url: data.avatar_url || profile?.avatar_url || null,
        avatar_public_consent_at: data.avatar_public_consent_at || null,
      }, "id");
    },
    onSuccess: () => {
      onComplete();
    },
  });

  const handleNext = () => {
    if (step < TOTAL_STEPS && validateCurrentStep()) setStep(step + 1);
  };

  const handleBack = () => {
    if (step > 1) setStep(step - 1);
  };

  const handleSubmit = () => {
    if (validateCurrentStep()) {
      createProfileMutation.mutate(formData);
    }
  };

  const validateCurrentStep = () => {
    switch (step) {
      case 1:
        return formData.height && formData.age;
      case 2:
        return formData.current_weight && formData.target_weight;
      case 3:
        return formData.goal;
      case 4:
        return formData.fitness_level;
      case 5:
        return formData.activity_level;
      case 6:
        // Avatar is optional; if URL set, consent must exist
        if (formData.avatar_url && !formData.avatar_public_consent_at) return false;
        return true;
      default:
        return true;
    }
  };

  const updateField = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <Dialog open={isOpen && !skipped} onOpenChange={() => {}}>
      <DialogContent className="flex max-h-[min(92dvh,720px)] w-[calc(100%-1.5rem)] max-w-md flex-col gap-0 overflow-hidden border-[#CEF17B]/20 bg-[#084734] p-0 sm:rounded-xl [&>button]:hidden">
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div className="absolute left-0 right-0 top-0 z-10 h-1 bg-white/10">
            <motion.div
              className="h-full bg-[#CEF17B]"
              initial={{ width: "0%" }}
              animate={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
              transition={{ duration: 0.3 }}
            />
          </div>

          <div className="shrink-0 px-5 pb-3 pt-7 text-center sm:px-6 sm:pt-8">
            <h2 className="mb-1 text-xl font-bold text-white sm:text-2xl">
              Seu Personal Trainer Digital
            </h2>
            <p className="text-sm text-[#CEEDB2]">
              Vamos criar seu plano personalizado — passo {step} de {TOTAL_STEPS}
            </p>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6">
            <AnimatePresence mode="wait">
              {step === 1 && (
                <motion.div
                  key="step1"
                  initial={{ x: 20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: -20, opacity: 0 }}
                  className="space-y-5 pb-2"
                >
                  <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-[#CEF17B]/20">
                    <User className="h-6 w-6 text-[#CEF17B]" />
                  </div>

                  <h3 className="mb-4 text-center text-lg font-bold text-white">
                    Informações Básicas
                  </h3>

                  <div>
                    <Label className="text-[#CEEDB2] mb-2 block">Gênero</Label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => updateField("gender", "male")}
                        className={`p-4 rounded-lg border-2 transition-all ${
                          formData.gender === "male"
                            ? "border-[#CEF17B] bg-[#CEF17B]/10"
                            : "border-white/10 hover:border-[#CEF17B]/50"
                        }`}
                      >
                        <span className="text-white font-semibold">Masculino</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => updateField("gender", "female")}
                        className={`p-4 rounded-lg border-2 transition-all ${
                          formData.gender === "female"
                            ? "border-[#CEF17B] bg-[#CEF17B]/10"
                            : "border-white/10 hover:border-[#CEF17B]/50"
                        }`}
                      >
                        <span className="text-white font-semibold">Feminino</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <Label className="text-[#CEEDB2] mb-2 block">Idade</Label>
                    <Input
                      type="number"
                      placeholder="Ex: 25"
                      value={formData.age}
                      onChange={(e) => updateField("age", e.target.value)}
                      className="bg-white/5 border-white/10 text-white text-lg h-14"
                    />
                  </div>

                  <div>
                    <Label className="text-[#CEEDB2] mb-2 block">Altura (cm)</Label>
                    <div className="relative">
                      <Ruler className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#CEF17B]/50" />
                      <Input
                        type="number"
                        placeholder="Ex: 175"
                        value={formData.height}
                        onChange={(e) => updateField("height", e.target.value)}
                        className="bg-white/5 border-white/10 text-white text-lg h-14 pl-12"
                      />
                    </div>
                  </div>
                </motion.div>
              )}

              {step === 2 && (
                <motion.div
                  key="step2"
                  initial={{ x: 20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: -20, opacity: 0 }}
                  className="space-y-6"
                >
                  <div className="w-16 h-16 rounded-full bg-[#CEF17B]/20 flex items-center justify-center mx-auto mb-4">
                    <Scale className="w-8 h-8 text-[#CEF17B]" />
                  </div>

                  <h3 className="text-xl font-bold text-white text-center mb-6">
                    Seu Peso
                  </h3>

                  <div>
                    <Label className="text-[#CEEDB2] mb-2 block">Peso Atual (kg)</Label>
                    <Input
                      type="number"
                      placeholder="Ex: 80"
                      value={formData.current_weight}
                      onChange={(e) => updateField("current_weight", e.target.value)}
                      className="bg-white/5 border-white/10 text-white text-lg h-14"
                    />
                  </div>

                  <div>
                    <Label className="text-[#CEEDB2] mb-2 block">Peso Desejado (kg)</Label>
                    <Input
                      type="number"
                      placeholder="Ex: 75"
                      value={formData.target_weight}
                      onChange={(e) => updateField("target_weight", e.target.value)}
                      className="bg-white/5 border-white/10 text-white text-lg h-14"
                    />
                  </div>
                </motion.div>
              )}

              {step === 3 && (
                <motion.div
                  key="step3"
                  initial={{ x: 20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: -20, opacity: 0 }}
                  className="space-y-6"
                >
                  <div className="w-16 h-16 rounded-full bg-[#CEF17B]/20 flex items-center justify-center mx-auto mb-4">
                    <Target className="w-8 h-8 text-[#CEF17B]" />
                  </div>

                  <h3 className="text-xl font-bold text-white text-center mb-6">
                    Qual seu objetivo?
                  </h3>

                  <div className="space-y-3">
                    {[
                      { value: "weight_loss", label: "Perder Peso", desc: "Queimar gordura e definir" },
                      { value: "muscle_gain", label: "Ganhar Massa", desc: "Hipertrofia muscular" },
                      { value: "maintenance", label: "Manter Peso", desc: "Estabilizar e tonificar" },
                    ].map((option) => (
                      <button
                        type="button"
                        key={option.value}
                        onClick={() => updateField("goal", option.value)}
                        className={`w-full p-4 rounded-lg border-2 transition-all text-left ${
                          formData.goal === option.value
                            ? "border-[#CEF17B] bg-[#CEF17B]/10"
                            : "border-white/10 hover:border-[#CEF17B]/50"
                        }`}
                      >
                        <div className="text-white font-semibold">{option.label}</div>
                        <div className="text-[#CEEDB2] text-sm">{option.desc}</div>
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}

              {step === 4 && (
                <motion.div
                  key="step4"
                  initial={{ x: 20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: -20, opacity: 0 }}
                  className="space-y-6"
                >
                  <div className="w-16 h-16 rounded-full bg-[#CEF17B]/20 flex items-center justify-center mx-auto mb-4">
                    <Activity className="w-8 h-8 text-[#CEF17B]" />
                  </div>

                  <h3 className="text-xl font-bold text-white text-center mb-6">
                    Qual seu nível de treino?
                  </h3>

                  <div className="space-y-3">
                    {[
                      { value: "Iniciante", label: "Iniciante", desc: "Pouca ou nenhuma experiência com treinos" },
                      { value: "Intermediário", label: "Intermediário", desc: "Treino regular há alguns meses" },
                      { value: "Avançado", label: "Avançado", desc: "Treino consistente há mais de 1 ano" },
                    ].map((option) => (
                      <button
                        type="button"
                        key={option.value}
                        onClick={() => updateField("fitness_level", option.value)}
                        className={`w-full p-4 rounded-lg border-2 transition-all text-left ${
                          formData.fitness_level === option.value
                            ? "border-[#CEF17B] bg-[#CEF17B]/10"
                            : "border-white/10 hover:border-[#CEF17B]/50"
                        }`}
                      >
                        <div className="text-white font-semibold">{option.label}</div>
                        <div className="text-[#CEEDB2] text-sm">{option.desc}</div>
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}

              {step === 5 && (
                <motion.div
                  key="step5"
                  initial={{ x: 20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: -20, opacity: 0 }}
                  className="space-y-3 pb-2"
                >
                  <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#CEF17B]/20">
                    <Activity className="h-5 w-5 text-[#CEF17B]" />
                  </div>

                  <h3 className="text-center text-lg font-bold text-white">
                    Frequência Semanal
                  </h3>

                  <div className="space-y-2">
                    {[
                      { value: "sedentary", label: "Sedentário", desc: "Pouco ou nenhum exercício" },
                      { value: "light", label: "Leve", desc: "Exercício 1-3x por semana" },
                      { value: "moderate", label: "Moderado", desc: "Exercício 3-5x por semana" },
                      { value: "active", label: "Ativo", desc: "Exercício 6-7x por semana" },
                      { value: "very_active", label: "Muito Ativo", desc: "Exercício 2x por dia" },
                    ].map((option) => (
                      <button
                        type="button"
                        key={option.value}
                        onClick={() => updateField("activity_level", option.value)}
                        className={`w-full rounded-lg border-2 px-3 py-2.5 text-left transition-all ${
                          formData.activity_level === option.value
                            ? "border-[#CEF17B] bg-[#CEF17B]/10"
                            : "border-white/10 hover:border-[#CEF17B]/50"
                        }`}
                      >
                        <div className="text-sm font-semibold text-white">{option.label}</div>
                        <div className="text-xs text-[#CEEDB2]">{option.desc}</div>
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}

              {step === 6 && (
                <motion.div
                  key="step6"
                  initial={{ x: 20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: -20, opacity: 0 }}
                  className="space-y-6 text-center"
                >
                  <div className="w-16 h-16 rounded-full bg-[#CEF17B]/20 flex items-center justify-center mx-auto mb-4">
                    <Camera className="w-8 h-8 text-[#CEF17B]" />
                  </div>

                  <h3 className="text-xl font-bold text-white mb-2">
                    Foto de perfil
                  </h3>
                  <p className="text-sm text-[#CEEDB2] mb-4">
                    Opcional. Se adicionar, ela poderá aparecer no Ranking Global.
                  </p>

                  <div className="flex flex-col items-center">
                    <ProfileAvatarPicker
                      avatarUrl={formData.avatar_url}
                      name={user?.full_name || user?.email}
                      hasConsent={!!formData.avatar_public_consent_at}
                      showRemove
                      onChange={(next) => {
                        setFormData((prev) => ({
                          ...prev,
                          avatar_url: next.avatar_url ?? null,
                          avatar_public_consent_at:
                            next.avatar_public_consent_at ?? prev.avatar_public_consent_at,
                        }));
                      }}
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {createProfileMutation.isError && (
            <div className="px-5 pt-2 text-center sm:px-6">
              <p role="alert" className="text-sm text-red-300">Não foi possível salvar agora. Tente novamente.</p>
              <button type="button" onClick={() => setSkipped(true)} className="text-sm text-[#CEEDB2] underline">
                Pular por agora
              </button>
            </div>
          )}

          <div className="flex shrink-0 gap-3 border-t border-white/10 bg-[#084734] px-5 py-4 sm:px-6">
              {step > 1 && (
                <Button
                  type="button"
                  onClick={handleBack}
                  variant="outline"
                  className="flex-1 border-white/20 bg-white/95 text-[#0F1C1B] hover:bg-white hover:text-[#0F1C1B]"
                >
                  <ChevronLeft className="w-4 h-4 mr-2" />
                  Voltar
                </Button>
              )}

              {step < TOTAL_STEPS ? (
                <Button
                  type="button"
                  onClick={handleNext}
                  disabled={!validateCurrentStep()}
                  className="flex-1 border-0 bg-gradient-to-r from-[#FFFDEE] via-[#CEF17B] to-[#E3EF26] font-bold text-[#084734] shadow-[0_4px_14px_rgba(206,241,123,0.35)] hover:brightness-105 disabled:opacity-40"
                >
                  Continuar
                  <ChevronRight className="w-4 h-4 ml-2" />
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={handleSubmit}
                  disabled={!validateCurrentStep() || createProfileMutation.isPending}
                  className="flex-1 border-0 bg-gradient-to-r from-[#FFFDEE] via-[#CEF17B] to-[#E3EF26] font-bold text-[#084734] shadow-[0_4px_14px_rgba(206,241,123,0.35)] hover:brightness-105 disabled:opacity-40"
                >
                  {createProfileMutation.isPending ? "Criando seu plano..." : "Começar!"}
                </Button>
              )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
