"use client";

import { use } from "react";
import { AdminTitle, ErrorBox, Loading, useAdminData } from "@/components/admin/ui";
import { ProductForm, type AdminProduct } from "@/components/admin/ProductForm";

export default function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, error } = useAdminData<AdminProduct>(`/admin/products/${id}`);
  return (
    <>
      <AdminTitle title={data?.name ?? "Editar producto"} subtitle={data?.isDemo ? "Producto de demostración: reemplázalo por tu catálogo real." : undefined} />
      <ErrorBox message={error} />
      {data ? <ProductForm initial={data} /> : !error && <Loading />}
    </>
  );
}
