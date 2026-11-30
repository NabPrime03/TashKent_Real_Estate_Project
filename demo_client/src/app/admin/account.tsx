import React, { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { Edit3, FileText, Users, X } from "lucide-react-native";
import { useApp } from "@/context/AppContext";
import { DEFAULT_TERMS } from "@/services/mockData";
import { UserRole } from "@/types";
import { Badge } from "@/components/common/Badge";
import { Button } from "@/components/common/Button";
import { Card } from "@/components/common/Card";
import { Input } from "@/components/common/Input";

export default function AdminAccountScreen() {
  const {
    state,
    currentUser,
    updateProfile,
    updateTerms,
    createUser,
    toggleUserActive,
    issueDocument,
  } = useApp();

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    first_name: currentUser?.first_name || "",
    last_name: currentUser?.last_name || "",
    email: currentUser?.email || "",
    phone: currentUser?.phone || "",
    address: currentUser?.address || "",
  });

  const [termsModalOpen, setTermsModalOpen] = useState(false);
  const [termsDraft, setTermsDraft] = useState(state.terms);
  const [termsMode, setTermsMode] = useState<"preview" | "edit">("preview");

  const [tab, setTab] = useState<"users" | "docs">("users");
  const [newUser, setNewUser] = useState<{
    first_name: string;
    last_name: string;
    username: string;
    email: string;
    phone: string;
    role: UserRole;
    password: string;
  }>({
    first_name: "",
    last_name: "",
    username: "",
    email: "",
    phone: "",
    role: "customer",
    password: "password123",
  });

  const [newDoc, setNewDoc] = useState({
    userId: state.users.find((u) => u.role === "customer")?.id || "",
    name: "",
    document_type: "Ownership Certificate",
    fileName: "Certificate.pdf",
  });

  if (!currentUser) return null;

  return (
    <ScrollView className="flex-1 bg-cream px-4 py-6">
      <View className="mx-auto w-full max-w-[1180px]">
        <Text className="text-[10px] font-bold tracking-[2.2px] text-gold-muted">
          ADMINISTRATION
        </Text>
        <Text className="mt-1.5 mb-6 font-serif text-4xl font-medium text-forest-ink">
          Account &amp; Registry Management
        </Text>

        <View className="flex-row flex-wrap gap-4">
          <Card className="min-w-[280px] flex-1">
            <View className="mb-3 flex-row items-center justify-between">
              <View>
                <Text className="text-sm font-bold text-forest-ink">
                  Admin Details
                </Text>
                <Text className="text-xs text-[#8b988f]">
                  Signed-in administrator profile
                </Text>
              </View>
              <Button
                title={editing ? "Cancel" : "Edit"}
                variant="outline"
                icon={<Edit3 size={14} color="#18342e" />}
                onPress={() => setEditing((v) => !v)}
              />
            </View>

            {!editing ? (
              <View className="gap-1.5">
                <Text className="text-sm font-bold text-forest-ink">
                  {currentUser.first_name} {currentUser.last_name}
                </Text>
                <Text className="text-xs text-[#849188]">
                  {currentUser.email}
                </Text>
                <Text className="text-xs text-[#849188]">
                  {currentUser.phone}
                </Text>
                <Text className="text-xs text-[#849188]">
                  {currentUser.address}
                </Text>
              </View>
            ) : (
              <View className="gap-3">
                <Input
                  label="First Name"
                  value={form.first_name}
                  onChangeText={(first_name) =>
                    setForm({ ...form, first_name })
                  }
                />
                <Input
                  label="Last Name"
                  value={form.last_name}
                  onChangeText={(last_name) => setForm({ ...form, last_name })}
                />
                <Input
                  label="Email"
                  value={form.email}
                  onChangeText={(email) => setForm({ ...form, email })}
                />
                <Input
                  label="Phone"
                  value={form.phone}
                  onChangeText={(phone) => setForm({ ...form, phone })}
                />
                <Input
                  label="Office Address"
                  value={form.address}
                  onChangeText={(address) => setForm({ ...form, address })}
                />
                <Button
                  title="Save Details"
                  onPress={() => {
                    updateProfile(currentUser.id, form);
                    setEditing(false);
                  }}
                />
              </View>
            )}
          </Card>

          <Card className="min-w-[280px] flex-1 justify-between">
            <View>
              <Text className="text-sm font-bold text-forest-ink">
                Trusted Agreement Terms
              </Text>
              <Text className="mt-1 text-xs text-[#8b988f]">
                {state.terms.title}
              </Text>
              <Text className="mt-3 text-xs leading-5 text-[#68776e]">
                {state.terms.subtitle}
              </Text>
              <Text className="mt-2 text-xs text-[#849188]">
                {state.terms.sections.length} active sections
              </Text>
            </View>
            <Button
              title="Preview / Edit Terms"
              onPress={() => {
                setTermsDraft(state.terms);
                setTermsMode("preview");
                setTermsModalOpen(true);
              }}
              className="mt-4"
            />
          </Card>
        </View>

        <Card>
          <View className="mb-5 flex-row gap-2 rounded-lg bg-[#f1f4ef] p-1">
            <Pressable
              onPress={() => setTab("users")}
              className={`flex-1 flex-row items-center justify-center gap-2 rounded-md py-2.5 ${
                tab === "users" ? "bg-forest" : ""
              }`}
            >
              <Users size={15} color={tab === "users" ? "#fff" : "#52645c"} />
              <Text
                className={`text-xs font-semibold ${
                  tab === "users" ? "text-white" : "text-[#52645c]"
                }`}
              >
                Manage Users
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setTab("docs")}
              className={`flex-1 flex-row items-center justify-center gap-2 rounded-md py-2.5 ${
                tab === "docs" ? "bg-forest" : ""
              }`}
            >
              <FileText size={15} color={tab === "docs" ? "#fff" : "#52645c"} />
              <Text
                className={`text-xs font-semibold ${
                  tab === "docs" ? "text-white" : "text-[#52645c]"
                }`}
              >
                Documents
              </Text>
            </Pressable>
          </View>

          {tab === "users" ? (
            <View className="gap-4">
              <Text className="text-sm font-bold text-forest-ink">
                Create User Account
              </Text>
              <View className="flex-row flex-wrap gap-3">
                <Input
                  label="First Name"
                  value={newUser.first_name}
                  onChangeText={(first_name) =>
                    setNewUser({ ...newUser, first_name })
                  }
                  className="min-w-[140px] flex-1"
                />
                <Input
                  label="Last Name"
                  value={newUser.last_name}
                  onChangeText={(last_name) =>
                    setNewUser({ ...newUser, last_name })
                  }
                  className="min-w-[140px] flex-1"
                />
                <Input
                  label="Username"
                  value={newUser.username}
                  onChangeText={(username) =>
                    setNewUser({ ...newUser, username })
                  }
                  className="min-w-[140px] flex-1"
                />
              </View>
              <View className="flex-row flex-wrap gap-3">
                <Input
                  label="Email"
                  value={newUser.email}
                  onChangeText={(email) => setNewUser({ ...newUser, email })}
                  className="min-w-[160px] flex-1"
                />
                <Input
                  label="Phone"
                  value={newUser.phone}
                  onChangeText={(phone) => setNewUser({ ...newUser, phone })}
                  className="min-w-[140px] flex-1"
                />
              </View>
              <View className="flex-row flex-wrap items-center gap-2">
                <Text className="text-xs font-semibold text-[#294a39]">
                  Role:
                </Text>
                {(["customer", "admin", "manager"] as UserRole[]).map((r) => (
                  <Pressable
                    key={r}
                    onPress={() => setNewUser({ ...newUser, role: r })}
                    className={`rounded-lg border px-3 py-1.5 ${
                      newUser.role === r
                        ? "border-forest bg-forest"
                        : "border-[#dce3da] bg-white"
                    }`}
                  >
                    <Text
                      className={`text-xs font-semibold ${
                        newUser.role === r ? "text-white" : "text-forest-ink"
                      }`}
                    >
                      {r}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Button
                title="+ Create User"
                variant="secondary"
                onPress={() => {
                  if (!newUser.username.trim() || !newUser.first_name.trim())
                    return;
                  createUser(newUser);
                  setNewUser({
                    first_name: "",
                    last_name: "",
                    username: "",
                    email: "",
                    phone: "",
                    role: "customer",
                    password: "password123",
                  });
                }}
              />

              <View className="mt-2 gap-2 border-t border-[#edf0eb] pt-4">
                {state.users.map((u) => (
                  <View
                    key={u.id}
                    className="flex-row flex-wrap items-center justify-between gap-2 border-b border-[#eff1ed] py-2.5"
                  >
                    <View>
                      <Text className="text-xs font-bold text-forest-ink">
                        {u.first_name} {u.last_name} ({u.username})
                      </Text>
                      <Text className="text-[11px] text-[#849188]">
                        {u.id} · {u.role} · {u.email}
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-2">
                      <Badge
                        label={u.active ? "active" : "inactive"}
                        variant={u.active ? "paid" : "cancelled"}
                      />
                      <Button
                        title={u.active ? "Deactivate" : "Activate"}
                        variant="outline"
                        onPress={() => toggleUserActive(u.id)}
                      />
                    </View>
                  </View>
                ))}
              </View>
            </View>
          ) : (
            <View className="gap-4">
              <Text className="text-sm font-bold text-forest-ink">
                Issue Document to Buyer
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {state.users
                  .filter((u) => u.role === "customer")
                  .map((u) => (
                    <Pressable
                      key={u.id}
                      onPress={() => setNewDoc({ ...newDoc, userId: u.id })}
                      className={`rounded-lg border px-3 py-1.5 ${
                        newDoc.userId === u.id
                          ? "border-forest bg-forest"
                          : "border-[#dce3da] bg-white"
                      }`}
                    >
                      <Text
                        className={`text-xs font-semibold ${
                          newDoc.userId === u.id
                            ? "text-white"
                            : "text-forest-ink"
                        }`}
                      >
                        {u.first_name} {u.last_name}
                      </Text>
                    </Pressable>
                  ))}
              </View>
              <Input
                label="Document Name"
                value={newDoc.name}
                onChangeText={(name) => setNewDoc({ ...newDoc, name })}
                placeholder="e.g. Plot A1 Allotment Letter"
              />
              <Input
                label="Document Type"
                value={newDoc.document_type}
                onChangeText={(document_type) =>
                  setNewDoc({ ...newDoc, document_type })
                }
              />
              <Input
                label="File Name"
                value={newDoc.fileName}
                onChangeText={(fileName) => setNewDoc({ ...newDoc, fileName })}
              />
              <Button
                title="Issue Document"
                variant="secondary"
                onPress={() => {
                  if (!newDoc.name.trim() || !newDoc.userId) return;
                  issueDocument(newDoc);
                  setNewDoc({ ...newDoc, name: "" });
                }}
              />

              <View className="mt-2 gap-2 border-t border-[#edf0eb] pt-4">
                {state.documents.map((d) => (
                  <View
                    key={d.id}
                    className="flex-row flex-wrap items-center justify-between border-b border-[#eff1ed] py-2.5"
                  >
                    <View>
                      <Text className="text-xs font-bold text-forest-ink">
                        {d.name}
                      </Text>
                      <Text className="text-[11px] text-[#849188]">
                        {d.userId} · {d.document_type} · {d.fileName}
                      </Text>
                    </View>
                    <Text className="text-[11px] text-[#9aa49d]">
                      {d.issuedDate}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}
        </Card>

        {/* Terms Modal */}
        <Modal
          visible={termsModalOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setTermsModalOpen(false)}
        >
          <View className="flex-1 items-center justify-center bg-black/60 p-4">
            <ScrollView className="max-h-[85vh] w-full max-w-[680px] rounded-2xl bg-white p-6">
              <View className="mb-4 flex-row items-center justify-between">
                <Text className="font-serif text-2xl text-forest-ink">
                  Trusted Agreement Manager
                </Text>
                <Pressable
                  onPress={() => setTermsModalOpen(false)}
                  className="h-8 w-8 items-center justify-center rounded-full bg-[#f1f4ef]"
                >
                  <X size={17} color="#18342e" />
                </Pressable>
              </View>

              <View className="mb-4 flex-row gap-2 rounded-lg bg-[#f1f4ef] p-1">
                <Pressable
                  onPress={() => setTermsMode("preview")}
                  className={`flex-1 items-center rounded-md py-2 ${
                    termsMode === "preview" ? "bg-forest" : ""
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      termsMode === "preview" ? "text-white" : "text-[#52645c]"
                    }`}
                  >
                    Preview
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setTermsMode("edit")}
                  className={`flex-1 items-center rounded-md py-2 ${
                    termsMode === "edit" ? "bg-forest" : ""
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      termsMode === "edit" ? "text-white" : "text-[#52645c]"
                    }`}
                  >
                    Edit Terms
                  </Text>
                </Pressable>
              </View>

              {termsMode === "preview" ? (
                <View className="gap-3">
                  <Text className="font-serif text-xl text-forest">
                    {termsDraft.title}
                  </Text>
                  <Text className="text-xs text-[#849188]">
                    {termsDraft.subtitle}
                  </Text>
                  {termsDraft.sections.map((s) => (
                    <View
                      key={s.id}
                      className="rounded-lg border border-[#edf0eb] p-3"
                    >
                      <Text className="font-serif text-base text-forest">
                        {s.heading}
                      </Text>
                      <Text className="mt-1 text-xs leading-5 text-[#52645c]">
                        {s.body}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : (
                <View className="gap-3">
                  <Input
                    label="Title"
                    value={termsDraft.title}
                    onChangeText={(title) =>
                      setTermsDraft({ ...termsDraft, title })
                    }
                  />
                  <Input
                    label="Subtitle"
                    value={termsDraft.subtitle}
                    onChangeText={(subtitle) =>
                      setTermsDraft({ ...termsDraft, subtitle })
                    }
                  />
                  {termsDraft.sections.map((s, idx) => (
                    <View
                      key={s.id}
                      className="gap-2 rounded-lg border border-[#e8ece6] p-3"
                    >
                      <Input
                        label="Section Heading"
                        value={s.heading}
                        onChangeText={(heading) =>
                          setTermsDraft({
                            ...termsDraft,
                            sections: termsDraft.sections.map((sec, i) =>
                              i === idx ? { ...sec, heading } : sec
                            ),
                          })
                        }
                      />
                      <Input
                        label="Section Body"
                        value={s.body}
                        multiline
                        numberOfLines={3}
                        onChangeText={(body) =>
                          setTermsDraft({
                            ...termsDraft,
                            sections: termsDraft.sections.map((sec, i) =>
                              i === idx ? { ...sec, body } : sec
                            ),
                          })
                        }
                      />
                    </View>
                  ))}
                </View>
              )}

              <View className="mt-5 flex-row gap-3 pb-4">
                <Button
                  title="Save Terms"
                  onPress={() => {
                    updateTerms(termsDraft);
                    setTermsModalOpen(false);
                  }}
                />
                <Button
                  title="Reset Default"
                  variant="outline"
                  onPress={() => {
                    setTermsDraft(DEFAULT_TERMS);
                    updateTerms(DEFAULT_TERMS);
                  }}
                />
              </View>
            </ScrollView>
          </View>
        </Modal>
      </View>
    </ScrollView>
  );
}
