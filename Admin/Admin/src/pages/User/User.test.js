import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";
import User from "./index";

jest.mock("../../services/Api", () => ({}));

const ME = "a0000000000000000000000a";
const U = (extra = {}) => ({ _id: "u1", full_name: "Nguyễn Thị Ánh", email: "anh@shop.vn", phone: "0912345678", role: "member", address: null, createdAt: "2026-10-01T03:00:00.000Z", updatedAt: "2026-10-02T03:00:00.000Z", ...extra });
const ADMIN = U({ _id: ME, full_name: "Quản trị", email: "admin@shop.vn", role: "admin", phone: null });
const OTHER_ADMIN = U({ _id: "a2", full_name: "Admin 2", email: "admin2@shop.vn", role: "admin" });
const list = (docs, total = docs.length, totalPages = 1) => ({ data: { data: { docs, total, totalPages }, pages: { totalRows: total, totalPages } } });
let loc;
const Spy = () => {
    loc = useLocation();
    return null;
};
const tick = () => act(() => new Promise((r) => setTimeout(r, 0)));

function renderList(api, confirmFn = () => true) {
    render(
        <MemoryRouter initialEntries={["/user"]}>
            <Spy />
            <Routes>
                <Route path="/user" element={<User api={api} confirmFn={confirmFn} meId={ME} />} />
            </Routes>
        </MemoryRouter>
    );
}

test("danh sách: dữ liệu thật, chỉ có nút xóa (không thêm/sửa/chặn); không tự xóa, không xóa admin", async () => {
    const api = { getUsers: jest.fn().mockResolvedValue(list([ADMIN, OTHER_ADMIN, U(), U({ _id: "u2", email: "binh@shop.vn", full_name: "Trần Bình" })])) };
    renderList(api);
    expect(await screen.findByText("Nguyễn Thị Ánh")).toBeInTheDocument();
    expect(screen.getByText("Có 4 tài khoản")).toBeInTheDocument();
    expect(screen.getByText("(bạn)")).toBeInTheDocument();
    expect(document.querySelector('a[href$=".html"]')).toBeNull();
    // Không có chức năng thêm hoặc sửa thông tin thành viên.
    expect(screen.queryByText(/Thêm thành viên/)).toBeNull();
    expect(screen.queryByText(/Sửa/)).toBeNull();
    expect(document.querySelector('a[href^="/user-add"], a[href^="/user-edit"]')).toBeNull();
    expect(screen.getByText(/quyền riêng tư/)).toBeInTheDocument();
    // Không có chức năng chặn; mỗi dòng chỉ có một nút Xóa.
    expect(screen.queryByText(/Chặn|Bỏ chặn|Trạng thái/)).toBeNull();
    expect(screen.getAllByRole("button", { name: /Xóa|xóa/ })).toHaveLength(4);
    expect(screen.getByRole("button", { name: "Không thể tự xóa tài khoản của chính mình." })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Không xóa được tài khoản quản trị viên." })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Xóa tài khoản anh@shop.vn" })).toBeEnabled();
    expect(screen.queryByText(/password|\$2b\$/i)).toBeNull();
    await tick();
});

test("tìm kiếm, lọc vai trò, phân trang gửi lên backend", async () => {
    const api = { getUsers: jest.fn().mockResolvedValueOnce(list([U()], 45, 3)).mockResolvedValue(list([])) };
    renderList(api);
    await screen.findByText("Nguyễn Thị Ánh");
    expect(api.getUsers).toHaveBeenLastCalledWith({ params: { page: 1, limit: 20 } });
    fireEvent.click(screen.getByRole("link", { name: "3" }));
    await waitFor(() => expect(api.getUsers).toHaveBeenLastCalledWith({ params: { page: 3, limit: 20 } }));
    fireEvent.change(screen.getByLabelText("Vai trò"), { target: { value: "member" } });
    await waitFor(() => expect(api.getUsers).toHaveBeenLastCalledWith({ params: { page: 1, limit: 20, role: "member" } }));
    fireEvent.change(screen.getByLabelText("Tìm theo họ tên, email hoặc số điện thoại"), { target: { value: "anh" } });
    fireEvent.click(screen.getByRole("button", { name: "Tìm" }));
    await waitFor(() => expect(api.getUsers).toHaveBeenLastCalledWith({ params: { page: 1, limit: 20, q: "anh", role: "member" } }));
    expect(await screen.findByText("Không có tài khoản nào phù hợp.")).toBeInTheDocument();
});

test("xóa thành viên phải xác nhận; thành công / lỗi đều có thông báo", async () => {
    const confirmFn = jest.fn().mockReturnValueOnce(false).mockReturnValue(true);
    const api = {
        getUsers: jest.fn().mockResolvedValue(list([U()])),
        deleteUser: jest.fn().mockResolvedValueOnce({ data: {} }).mockRejectedValueOnce({ response: { status: 403, data: { message: "Không thể xóa tài khoản quản trị viên." } } }),
    };
    renderList(api, confirmFn);
    const btn = await screen.findByRole("button", { name: "Xóa tài khoản anh@shop.vn" });
    fireEvent.click(btn);
    expect(confirmFn).toHaveBeenLastCalledWith(expect.stringContaining("không hoàn tác"));
    expect(api.deleteUser).not.toHaveBeenCalled();
    fireEvent.click(btn);
    expect(await screen.findByText("Đã xóa tài khoản anh@shop.vn.")).toBeInTheDocument();
    expect(api.deleteUser).toHaveBeenCalledWith("u1");
    fireEvent.click(await screen.findByRole("button", { name: "Xóa tài khoản anh@shop.vn" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Không thể xóa tài khoản quản trị viên.");
});

test("API lỗi -> thông báo và thử lại", async () => {
    const api = { getUsers: jest.fn().mockRejectedValueOnce({ response: { status: 500, data: { message: "Lỗi server." } } }).mockResolvedValue(list([])) };
    renderList(api);
    expect(await screen.findByRole("alert")).toHaveTextContent("Lỗi server.");
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText("Chưa có tài khoản nào.")).toBeInTheDocument();
});
