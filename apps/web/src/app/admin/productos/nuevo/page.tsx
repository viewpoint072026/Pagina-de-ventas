"use client";

import { AdminTitle } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/ProductForm";

export default function NewProduct() {
  return (
    <>
      <AdminTitle title="Nuevo producto" subtitle="Los cambios se publican en la tienda al guardar con estado «Publicado»." />
      <ProductForm />
    </>
  );
}
