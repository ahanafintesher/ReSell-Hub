"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Form,
  Fieldset,
  TextField,
  Label,
  Input,
  TextArea,
  FieldError,
  Select,
  ListBox,
  Button,
} from "@heroui/react";
import { RefreshCw, ImagePlus, X, Loader2 } from "lucide-react";
import { useSession } from "@/lib/auth-client";
import { createProduct } from "@/lib/actions/product";
import { getAllCategories } from "@/lib/actions/categories";
import toast from "react-hot-toast";

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

export default function AddProductPage() {
  const [errors, setErrors] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [image, setImage] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const fileInputRef = useRef(null);
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const fetchCategories = async () => {
    setCategoriesLoading(true);
    setCategoriesError(null);
    try {
      const res = await getAllCategories();
      if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
        setCategories(res.data);
      } else {
        setCategoriesError(res?.error || "Failed to load categories from server");
      }
    } catch (err) {
      setCategoriesError(err.message || "Failed to load categories from server");
    } finally {
      setCategoriesLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    async function init() {
      try {
        const res = await getAllCategories();
        if (!ignore) {
          if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
            setCategories(res.data);
          } else {
            setCategoriesError(res?.error || "Failed to load categories from server");
          }
        }
      } catch (err) {
        if (!ignore) {
          setCategoriesError(err.message || "Failed to load categories from server");
        }
      } finally {
        if (!ignore) {
          setCategoriesLoading(false);
        }
      }
    }
    init();
    return () => {
      ignore = true;
    };
  }, []);
  const {data,error} = useSession();
//   console.log("Session data:", data);
  const sellerInfo = data?.user?.email || "seller";
  const sellerName = data?.user?.name || "N/A";
//   console.log("Seller Info:", sellerInfo);
const uploadImageToImgbb = async (imageFile) => {
  const apiKey = process.env.NEXT_PUBLIC_IMGBB_API_KEY;
  if (!apiKey) {
    throw new Error("ImgBB API key is not configured.");
  }

  const formData = new FormData();
  formData.append("image", imageFile);

  const res = await fetch(
    `https://api.imgbb.com/1/upload?key=${apiKey}`,
    {
      method: "POST",
      body: formData,
    }
  );

  const result = await res.json();

  if (!res.ok || !result.success) {
    throw new Error(result.error?.message || "Image upload failed");
  }

  return result.data.display_url;
};

const handleImageChange = (e) => {
  const file = e.target.files?.[0];
  // Always clear native input value so re-selecting the same file triggers onChange
  e.target.value = "";

  if (!file) return;

  if (!file.type || !file.type.startsWith("image/")) {
    const msg = "Please select a valid image file (PNG, JPG, WEBP, GIF).";
    setErrors((prev) => ({ ...prev, image: msg }));
    toast.error(msg);
    return;
  }

  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    const msg = "Image size must be less than 5MB";
    setErrors((prev) => ({ ...prev, image: msg }));
    toast.error(msg);
    return;
  }

  const objectUrl = URL.createObjectURL(file);
  setImage(file);
  setPreviewUrl((prevUrl) => {
    if (prevUrl) URL.revokeObjectURL(prevUrl);
    return objectUrl;
  });
  setErrors((prev) => {
    if (!prev.image) return prev;
    const next = { ...prev };
    delete next.image;
    return next;
  });
};

const handleClearImage = () => {
  setImage(null);
  setPreviewUrl((prevUrl) => {
    if (prevUrl) URL.revokeObjectURL(prevUrl);
    return null;
  });
  if (fileInputRef.current) {
    fileInputRef.current.value = "";
  }
};


 const handleSubmit = async (e) => {
  e.preventDefault();
  if (isLoading) return;

  const formElement = e.currentTarget;
  const formData = new FormData(formElement);
  const data = Object.fromEntries(formData.entries());
  const selectedImage = image;

  const newErrors = {};

  if (!selectedImage) {
    newErrors.image = "Product image is required";
  }

  if (!data.title || !String(data.title).trim()) {
    newErrors.title = "Product title is required";
  }

  if (!data.description || !String(data.description).trim()) {
    newErrors.description = "Description is required";
  }

  if (!data.category) {
    newErrors.category = "Category is required";
  }

  if (!data.condition) {
    newErrors.condition = "Condition is required";
  }

  if (!data.price) {
    newErrors.price = "Price is required";
  }

  if (!data.stock) {
    newErrors.stock = "Stock quantity is required";
  }

  if (Object.keys(newErrors).length > 0) {
    setErrors(newErrors);
    return;
  }

  setErrors({});
  setIsLoading(true);

  try {
    // Upload image to imgbb
    const imageUrl = await uploadImageToImgbb(selectedImage);

    // Create product object with initial pending status
    const productData = {
      title: String(data.title).trim(),
      description: String(data.description).trim(),
      category: data.category,
      condition: data.condition,
      price: Number(data.price),
      stock: Number(data.stock),
      image: imageUrl,
      sellerInfo,
      sellerName,
      status: "pending",
      moderationStatus: "pending",
      isPubliclyVisible: false,
      createdAt: new Date(),
    };

    const res = await createProduct(productData);

    if (res.insertedId) {
      formElement.reset();
      handleClearImage();

      toast.success("Product submitted successfully! It is now pending admin approval before appearing publicly.");
    } else {
      console.error("Failed to create product:", res);
      toast.error(res?.message || "Failed to create product");
    }
  } catch (error) {
    console.error(error);
    toast.error(error.message || "Something went wrong");
  } finally {
    setIsLoading(false);
  }
};

  const inputClass =
    "w-full bg-white border border-gray-300 hover:border-gray-400 focus:border-black rounded-lg h-12 px-3 text-sm text-gray-900 outline-none transition-all";

  const textAreaClass =
    "w-full bg-white border border-gray-300 hover:border-gray-400 focus:border-black rounded-lg p-3 text-sm text-gray-900 outline-none transition-all";

  const triggerClasses =
    "w-full flex items-center justify-between bg-white border border-gray-300 hover:border-gray-400 h-12 rounded-lg px-3 text-gray-900 transition-all";

  const popoverClasses =
    "bg-white border border-gray-200 rounded-lg shadow-lg p-1";

  const listItemClasses =
    "p-2 rounded-md hover:bg-gray-100 cursor-pointer text-gray-800";

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white py-10 px-4">
      <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-gray-200 p-8 shadow-lg">
        {/* Header */}
        <div className="border-b border-gray-200 pb-6 mb-6">
          <h1 className="text-3xl font-bold text-gray-900">
            Add Product
          </h1>

          <p className="text-gray-500 text-sm mt-2">
            Create a new product listing for your marketplace.
          </p>
        </div>

        {/* Product Approval Workflow Notice */}
        <div className="mb-8 rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-xs sm:text-sm text-amber-900">
          <p className="font-semibold flex items-center gap-1.5">
            <span>ℹ️</span> Listing Approval Workflow
          </p>
          <p className="mt-1 text-amber-800 leading-relaxed">
            All newly submitted products initially receive <strong>Pending</strong> status.
            Our administrative team reviews listings to ensure marketplace safety. Once approved,
            your listing will automatically become publicly visible and available for buyers to purchase.
          </p>
        </div>

        <Form
          onSubmit={handleSubmit}
          validationErrors={errors}
          validationBehavior="aria"
          className="space-y-8"
        >
          <Fieldset className="space-y-6 w-full">
            <legend className="text-lg font-semibold text-gray-800 border-b border-gray-200 w-full pb-2">
              Product Information
            </legend>

            {/* Product Image (native file input outside TextField to avoid React Aria string value interference) */}
            <div className="flex flex-col gap-2 w-full">
              <label
                htmlFor="product-image-input"
                className="text-gray-700 text-sm font-medium"
              >
                Product Image
              </label>

              <input
                ref={fileInputRef}
                id="product-image-input"
                name="image"
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className={`w-full bg-white border rounded-lg py-2.5 px-3 text-sm text-gray-900 outline-none transition-all file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 cursor-pointer ${
                  errors.image
                    ? "border-rose-500"
                    : "border-gray-300 hover:border-gray-400 focus:border-black"
                }`}
              />

              {previewUrl && image && (
                <div className="mt-2 flex items-center gap-4 rounded-xl border border-gray-200 bg-gray-50 p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt={image.name || "Selected product preview"}
                    className="h-20 w-20 rounded-lg object-cover border border-gray-200 bg-white shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-gray-900 truncate">
                      {image.name}
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {(image.size / 1024).toFixed(1)} KB
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                      >
                        <ImagePlus className="h-3.5 w-3.5" />
                        Change Image
                      </button>
                      <button
                        type="button"
                        onClick={handleClearImage}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {errors.image && (
                <p className="text-xs text-rose-600" role="alert">
                  {errors.image}
                </p>
              )}
            </div>

            {/* Product Title */}
            <TextField
              name="title"
              isInvalid={!!errors.title}
              className="flex flex-col gap-2 w-full"
            >
              <Label className="text-gray-700 text-sm font-medium">
                Product Title
              </Label>

              <Input
                placeholder="e.g. iPhone 14 Pro Max"
                className={inputClass}
              />

              {errors.title && (
                <FieldError className="text-xs text-danger">
                  {errors.title}
                </FieldError>
              )}
            </TextField>

            {/* Description */}
            <TextField
              name="description"
              isInvalid={!!errors.description}
              className="flex flex-col gap-2 w-full"
            >
              <Label className="text-gray-700 text-sm font-medium">
                Description
              </Label>

              <TextArea
                rows={5}
                placeholder="Describe your product, features, condition, etc."
                className={textAreaClass}
              />

              {errors.description && (
                <FieldError className="text-xs text-danger">
                  {errors.description}
                </FieldError>
              )}
            </TextField>

            {/* Category */}
            <div className="w-full flex flex-col gap-1">
              <Select
                name="category"
                isInvalid={!!errors.category}
                isDisabled={categoriesLoading || categories.length === 0}
                className="w-full"
              >
                <div className="flex items-center justify-between mb-2">
                  <Label className="text-gray-700 text-sm font-medium">
                    Category
                  </Label>
                  {categoriesLoading && (
                    <span className="text-xs text-slate-500 flex items-center gap-1">
                      <RefreshCw className="h-3 w-3 animate-spin text-emerald-600" />
                      Loading backend categories...
                    </span>
                  )}
                </div>

                <Select.Trigger className={triggerClasses}>
                  <Select.Value
                    placeholder={
                      categoriesLoading
                        ? "Loading categories from server..."
                        : categoriesError
                        ? "Failed to load categories"
                        : categories.length === 0
                        ? "No categories available"
                        : "Select Category"
                    }
                  />
                  <Select.Indicator />
                </Select.Trigger>

                <Select.Popover className={popoverClasses}>
                  <ListBox>
                    {categories.map((cat) => (
                      <ListBox.Item
                        key={cat._id || cat.name}
                        id={cat.name}
                        textValue={cat.name}
                        className={listItemClasses}
                      >
                        {cat.name}
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>

              {errors.category && (
                <FieldError className="text-xs text-danger">
                  {errors.category}
                </FieldError>
              )}

              {categoriesError && (
                <div className="mt-1 flex items-center justify-between p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                  <span>{categoriesError}</span>
                  <button
                    type="button"
                    onClick={fetchCategories}
                    className="underline font-semibold hover:text-rose-900 ml-2 cursor-pointer flex items-center gap-1"
                  >
                    <RefreshCw className="h-3 w-3" /> Retry
                  </button>
                </div>
              )}
            </div>

            {/* Condition */}
            <Select
              name="condition"
              isInvalid={!!errors.condition}
              className="w-full"
            >
              <Label className="text-gray-700 text-sm font-medium mb-2 block">
                Product Condition
              </Label>

              <Select.Trigger className={triggerClasses}>
                <Select.Value placeholder="Select Condition" />
                <Select.Indicator />
              </Select.Trigger>

              <Select.Popover className={popoverClasses}>
                <ListBox>
                  <ListBox.Item
                    id="used"
                    textValue="Used"
                    className={listItemClasses}
                  >
                    Used
                  </ListBox.Item>

                  <ListBox.Item
                    id="like-new"
                    textValue="Like New"
                    className={listItemClasses}
                  >
                    Like New
                  </ListBox.Item>

                  <ListBox.Item
                    id="refurbished"
                    textValue="Refurbished"
                    className={listItemClasses}
                  >
                    Refurbished
                  </ListBox.Item>
                </ListBox>
              </Select.Popover>
            </Select>
            {errors.condition && (
              <p className="text-xs text-rose-600 -mt-4" role="alert">
                {errors.condition}
              </p>
            )}

            {/* Price & Stock */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <TextField
                name="price"
                isInvalid={!!errors.price}
                className="flex flex-col gap-2"
              >
                <Label className="text-gray-700 text-sm font-medium">
                  Price
                </Label>

                <Input
                  type="number"
                  placeholder="Enter price"
                  className={inputClass}
                />

                {errors.price && (
                  <FieldError className="text-xs text-danger">
                    {errors.price}
                  </FieldError>
                )}
              </TextField>

              <TextField
                name="stock"
                isInvalid={!!errors.stock}
                className="flex flex-col gap-2"
              >
                <Label className="text-gray-700 text-sm font-medium">
                  Stock Quantity
                </Label>

                <Input
                  type="number"
                  placeholder="Available stock"
                  className={inputClass}
                />

                {errors.stock && (
                  <FieldError className="text-xs text-danger">
                    {errors.stock}
                  </FieldError>
                )}
              </TextField>
            </div>
          </Fieldset>

          {/* Footer */}
          <div className="flex justify-end pt-6 border-t border-gray-200 w-full">
            <Button
              type="submit"
              color="primary"
              isDisabled={isLoading}
              className="px-8 h-11 rounded-lg font-medium"
            >
              {isLoading ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Uploading &amp; Submitting...
                </span>
              ) : (
                "Add Product"
              )}
            </Button>
          </div>
        </Form>
      </div>
    </div>
  );
}